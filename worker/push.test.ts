import { describe, expect, it } from 'vitest';
import { b64u, encrypt, hkdf, publicKeyOf, unb64u, vapidAuth, type Jwk } from './push';

const subtle = crypto.subtle;
const enc = new TextEncoder();

/** Faz o papel do iPhone: decifra como manda a RFC 8291. */
async function decrypt(body: Uint8Array, uaPriv: CryptoKey, uaPub: Uint8Array, auth: Uint8Array) {
  const salt = body.slice(0, 16), idlen = body[20], asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
  const asKey = await subtle.importKey('raw', asPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: asKey } as EcdhKeyDeriveParams, uaPriv, 256));
  const info = new Uint8Array([...enc.encode('WebPush: info\0'), ...uaPub, ...asPub]);
  const ikm = await hkdf(auth, ecdh, info, 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const k = await subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
  const pt = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: nonce }, k, ct));
  expect(pt[pt.length - 1]).toBe(2); // delimitador do último registro
  return new TextDecoder().decode(pt.slice(0, -1));
}

describe('web push', () => {
  it('o aparelho consegue decifrar a mensagem', async () => {
    const ua = (await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
    const uaPub = new Uint8Array(await subtle.exportKey('raw', ua.publicKey) as ArrayBuffer);
    const auth = crypto.getRandomValues(new Uint8Array(16));
    const msg = JSON.stringify({ title: 'Água', body: 'Hora de um copo 💧' });
    const body = await encrypt(msg, { endpoint: 'https://x', keys: { p256dh: b64u(uaPub), auth: b64u(auth) } });
    expect(await decrypt(body, ua.privateKey, uaPub, auth)).toBe(msg);
  });

  it('assinatura VAPID válida para a chave pública publicada', async () => {
    const kp = (await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const jwk = (await subtle.exportKey('jwk', kp.privateKey)) as Jwk;
    const h = await vapidAuth('https://web.push.apple.com/abc', jwk, 'https://app.exemplo', 1_700_000_000_000);
    const [, t, k] = h.match(/^vapid t=([^,]+), k=(.+)$/)!;
    expect(k).toBe(publicKeyOf(jwk));
    const [a, b, s] = t.split('.');
    const claims = JSON.parse(new TextDecoder().decode(unb64u(b)));
    expect(claims).toMatchObject({ aud: 'https://web.push.apple.com', sub: 'https://app.exemplo' });
    const pub = await subtle.importKey('raw', unb64u(k), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    expect(await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, unb64u(s), enc.encode(a + '.' + b))).toBe(true);
  });
});
