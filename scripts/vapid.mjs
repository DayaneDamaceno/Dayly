// Gera as chaves VAPID dos lembretes. A privada vai para .vapid.json (fora do git) e deve ser
// colada na Cloudflare como segredo VAPID_JWK. Só a chave pública é mostrada aqui.
// Uso: node scripts/vapid.mjs
import { existsSync, writeFileSync } from 'node:fs';
if (existsSync('.vapid.json')) { console.log('.vapid.json já existe: não sobrescrevi.'); process.exit(0); }
const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const { kty, crv, d, x, y } = await crypto.subtle.exportKey('jwk', kp.privateKey);
writeFileSync('.vapid.json', JSON.stringify({ kty, crv, d, x, y }));
console.log('Chave pública:', x.slice(0, 10) + '…  (privada salva em .vapid.json)');
