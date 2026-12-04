// Web Push sem biblioteca: criptografia aes128gcm (RFC 8291) e assinatura VAPID (RFC 8292) com WebCrypto.
// Roda no Worker da Cloudflare e no Node (testes).

export interface PushSub { endpoint: string; keys: { p256dh: string; auth: string } }
export type Jwk = { kty: 'EC'; crv: 'P-256'; d: string; x: string; y: string };

const enc = new TextEncoder();
export const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const subtle = () => crypto.subtle;
/** Parâmetros ECDH (os tipos do navegador e do Worker dão nomes diferentes ao mesmo objeto). */
export const ecdhParams = (pub: CryptoKey) => ({ name: 'ECDH', public: pub }) as unknown as Parameters<SubtleCrypto['deriveBits']>[0];

export async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) {
  const k = await subtle().importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await subtle().deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}

/** Cifra a mensagem para o aparelho (só ele consegue abrir). */
export async function encrypt(payload: string, sub: PushSub, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const eph = (await subtle().generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
  const asPub = new Uint8Array(await subtle().exportKey('raw', eph.publicKey) as ArrayBuffer);
  const uaKey = await subtle().importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await subtle().deriveBits(ecdhParams(uaKey), eph.privateKey, 256));
  const ikm = await hkdf(auth, ecdh, cat(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await subtle().importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(enc.encode(payload), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

export const publicKeyOf = (jwk: Jwk) => b64u(cat(new Uint8Array([4]), unb64u(jwk.x), unb64u(jwk.y)));

/** Cabeçalho Authorization VAPID para o servidor de push (Apple, Google, Mozilla). */
export async function vapidAuth(endpoint: string, jwk: Jwk, subject: string, now = Date.now()) {
  const aud = new URL(endpoint).origin;
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })));
  const key = await subtle().importKey('jwk', { ...jwk, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = new Uint8Array(await subtle().sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head + '.' + body)));
  return 'vapid t=' + head + '.' + body + '.' + b64u(sig) + ', k=' + publicKeyOf(jwk);
}

/** Envia. Devolve o status HTTP: 201 ok; 404/410 = inscrição morta (apagar). */
export async function sendPush(sub: PushSub, payload: unknown, jwk: Jwk, subject: string, ttl = 3600, urgency: 'normal' | 'high' = 'normal'): Promise<number> {
  const body = await encrypt(JSON.stringify(payload), sub);
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: { Authorization: await vapidAuth(sub.endpoint, jwk, subject), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(ttl), Urgency: urgency },
    body
  });
  return r.status;
}
