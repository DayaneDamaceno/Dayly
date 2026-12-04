// Converte a TACO (4ª ed., NEPA/UNICAMP, 2011) em JSON compacto para o app.
// Fonte usada: TACO.json de github.com/marcelosanto/tabela_taco (597 alimentos, valores por 100 g).
// Uso: node scripts/taco.mjs caminho/TACO.json
import { readFileSync, writeFileSync } from 'node:fs';

const src = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const num = v => (typeof v === 'number' && isFinite(v) ? Math.round(v * 10) / 10 : 0); // "Tr", "NA", "" → 0
const cats = [];
const foods = [];
for (const x of src) {
  if (typeof x.energy_kcal !== 'number') continue; // a TACO deixou alguns sem valor (ex.: leite UHT)
  let c = cats.indexOf(x.category);
  if (c < 0) { cats.push(x.category); c = cats.length - 1; }
  foods.push([x.id, x.description.trim(), c, Math.round(x.energy_kcal), num(x.protein_g), num(x.carbohydrate_g), num(x.lipid_g)]);
}
writeFileSync('src/data/taco.json', JSON.stringify({ fonte: 'TACO 4ª ed., NEPA/UNICAMP, 2011', cats, foods }));
console.log(foods.length, 'alimentos,', cats.length, 'grupos');
