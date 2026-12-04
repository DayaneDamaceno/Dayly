// Gera os ícones PNG a partir do favicon.svg (rodar: npm run icons)
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const svg = readFileSync(new URL('../public/favicon.svg', import.meta.url));
// ícone "cheio" (sem cantos): iOS e maskable aplicam a própria máscara
const full = Buffer.from(String(svg).replace('rx="112"', 'rx="0"'));
// maskable: desenho menor, dentro da área segura
const mask = Buffer.from(String(full).replace('<g fill="#141614">', '<g fill="#141614" transform="translate(76.8 76.8) scale(0.7)">'));

const out = (buf, size, name) => sharp(buf).resize(size, size).png().toFile(new URL('../public/' + name, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
await out(svg, 192, 'icon-192.png');
await out(svg, 512, 'icon-512.png');
await out(mask, 512, 'icon-maskable-512.png');
await out(full, 180, 'apple-touch-icon.png');
console.log('ícones gerados');
