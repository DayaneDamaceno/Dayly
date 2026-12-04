import taco from '../data/taco.json';

export interface Unit { l: string; g: number }
/** Valores por 100 g (ou 100 ml para líquidos). */
export interface Food { id: string; name: string; k: number; p: number; c?: number; f?: number; units: Unit[]; liquid: boolean; src: 'taco' | 'rotulo' | 'meu' }
export interface FoodItem { id: string; fid: string; name: string; amt: number; unit: string; g: number; kcal: number; p: number }
export type MealId = 'cafe' | 'lm' | 'alm' | 'lt' | 'jan';
export interface MealDef { id: MealId; name: string; short: string; time: string; from: number; snack?: boolean; sugg: string[] }

// Medidas caseiras dos alimentos mais comuns (a TACO só traz 100 g).
const U: Record<number, Unit[]> = {
  3: [{ l: 'colher de servir', g: 45 }], 561: [{ l: 'concha', g: 86 }], 410: [{ l: 'filé', g: 100 }], 377: [{ l: 'bife', g: 100 }],
  326: [{ l: 'colher de sopa', g: 25 }], 53: [{ l: 'unidade', g: 50 }], 52: [{ l: 'fatia', g: 25 }], 48: [{ l: 'fatia', g: 25 }],
  261: [{ l: 'colher de chá', g: 5 }], 263: [{ l: 'colher de chá', g: 5 }], 265: [{ l: 'colher de chá', g: 5 }],
  463: [{ l: 'fatia', g: 20 }], 461: [{ l: 'fatia', g: 30 }], 439: [{ l: 'fatia', g: 15 }], 424: [{ l: 'fatia', g: 15 }],
  488: [{ l: 'unidade', g: 50 }], 490: [{ l: 'unidade', g: 50 }], 533: [{ l: 'colher de sopa', g: 30 }], 7: [{ l: 'colher de sopa', g: 15 }],
  448: [{ l: 'pote', g: 170 }], 449: [{ l: 'pote', g: 170 }], 182: [{ l: 'unidade', g: 60 }], 178: [{ l: 'unidade', g: 60 }],
  222: [{ l: 'unidade', g: 130 }], 221: [{ l: 'unidade', g: 130 }], 226: [{ l: 'meia unidade', g: 150 }], 225: [{ l: 'fatia', g: 150 }],
  239: [{ l: 'unidade', g: 12 }], 208: [{ l: 'unidade', g: 180 }], 214: [{ l: 'unidade', g: 180 }], 215: [{ l: 'copo', g: 200 }],
  163: [{ l: 'colher de sopa', g: 30 }], 88: [{ l: 'unidade', g: 150 }], 91: [{ l: 'unidade', g: 140 }], 78: [{ l: 'folha', g: 10 }],
  157: [{ l: 'fatia', g: 15 }], 110: [{ l: 'colher de sopa', g: 12 }], 100: [{ l: 'ramo', g: 20 }], 260: [{ l: 'colher de sopa', g: 13 }],
  140: [{ l: 'unidade', g: 40 }], 18: [{ l: 'fatia', g: 60 }], 16: [{ l: 'fatia', g: 60 }], 13: [{ l: 'unidade', g: 6 }],
  495: [{ l: 'quadradinho', g: 5 }], 471: [{ l: 'xícara', g: 100 }], 480: [{ l: 'lata', g: 350 }], 481: [{ l: 'lata', g: 350 }],
  277: [{ l: 'colher de sopa', g: 20 }], 398: [{ l: 'coxa', g: 70 }]
};
// Para a busca achar pelo nome do dia a dia.
const ALIAS: Record<number, string> = {
  3: 'arroz branco', 561: 'feijao', 410: 'frango grelhado peito', 377: 'bife carne grelhada', 326: 'carne moida', 488: 'ovo cozido',
  490: 'ovo frito', 53: 'pao frances paozinho', 471: 'cafe preto coado', 463: 'mussarela queijo', 261: 'manteiga', 222: 'maca',
  182: 'banana', 226: 'mamao', 215: 'suco de laranja', 480: 'coca refri', 481: 'guarana refri', 88: 'batata doce', 7: 'aveia'
};

// Fora da TACO (ou sem valor nela): médias de rótulos. Bom conferir com o seu.
const EXTRAS: Food[] = [
  { id: 'x-leite', name: 'Leite integral (caixinha)', k: 60, p: 3, units: [{ l: 'ml', g: 1 }, { l: 'copo', g: 200 }], liquid: true, src: 'rotulo' },
  { id: 'x-leited', name: 'Leite desnatado (caixinha)', k: 34, p: 3.1, units: [{ l: 'ml', g: 1 }, { l: 'copo', g: 200 }], liquid: true, src: 'rotulo' },
  { id: 'x-whey', name: 'Whey protein concentrado', k: 400, p: 77, units: [{ l: 'g', g: 1 }, { l: 'scoop', g: 30 }], liquid: false, src: 'rotulo' },
  { id: 'x-iogg', name: 'Iogurte grego tradicional', k: 120, p: 5, units: [{ l: 'g', g: 1 }, { l: 'pote', g: 100 }], liquid: false, src: 'rotulo' },
  { id: 'x-peru', name: 'Peito de peru defumado', k: 100, p: 17, units: [{ l: 'g', g: 1 }, { l: 'fatia', g: 15 }], liquid: false, src: 'rotulo' },
  { id: 'x-gran', name: 'Granola tradicional', k: 420, p: 9, units: [{ l: 'g', g: 1 }, { l: 'colher de sopa', g: 12 }], liquid: false, src: 'rotulo' },
  { id: 'x-tap', name: 'Tapioca (goma hidratada)', k: 240, p: 0, units: [{ l: 'g', g: 1 }, { l: 'colher de sopa', g: 20 }], liquid: false, src: 'rotulo' },
  { id: 'x-pform', name: 'Pão de forma tradicional', k: 260, p: 9, units: [{ l: 'g', g: 1 }, { l: 'fatia', g: 25 }], liquid: false, src: 'rotulo' },
  { id: 'x-mac', name: 'Macarrão cozido', k: 158, p: 5.8, units: [{ l: 'g', g: 1 }, { l: 'pegador', g: 110 }], liquid: false, src: 'rotulo' },
  { id: 'x-tila', name: 'Tilápia grelhada', k: 128, p: 26, units: [{ l: 'g', g: 1 }, { l: 'filé', g: 120 }], liquid: false, src: 'rotulo' },
  { id: 'x-req', name: 'Requeijão cremoso', k: 260, p: 9, units: [{ l: 'g', g: 1 }, { l: 'colher de sopa', g: 30 }], liquid: false, src: 'rotulo' }
];

const BEBIDAS = (taco.cats as string[]).findIndex(c => c.startsWith('Bebidas'));
const isLiquid = (cat: number, name: string) => cat === BEBIDAS || /\bsuco\b|^leite, de vaca(?!.*p[oó])|^caf[eé], infus/i.test(name);

export const FOODS: Food[] = (taco.foods as [number, string, number, number, number, number, number][]).map(([id, name, cat, k, p, c, f]): Food => {
  const liquid = isLiquid(cat, name);
  return { id: 't' + id, name, k, p, c, f, liquid, src: 'taco' as const, units: [{ l: liquid ? 'ml' : 'g', g: 1 }, ...(U[id] || [])] };
}).concat(EXTRAS);

export const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const searchText = new Map(FOODS.map(f => [f.id, norm(f.name.replace(/,/g, ' ') + ' ' + (ALIAS[+f.id.slice(1)] || ''))]));
const aliasText = new Map(FOODS.filter(f => f.src === 'taco' && ALIAS[+f.id.slice(1)]).map(f => [f.id, norm(ALIAS[+f.id.slice(1)])]));

/** Busca por todas as palavras; aparece primeiro o que você mais usa, depois o nome mais curto. */
export function searchFoods(q: string, all: Food[], uses: Record<string, number> = {}, limit = 8): Food[] {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const text = (f: Food) => searchText.get(f.id) ?? norm(f.name);
  const hits = all.filter(f => { const t = text(f); return words.every(w => t.includes(w)); });
  const score = (f: Food) => {
    const t = text(f), first = t.split(' ')[0], al = aliasText.get(f.id);
    return (uses[f.id] || 0) * 10 + (al && words.every(w => al.includes(w)) ? 8 : 0) + (first.startsWith(words[0]) ? 6 : 0) + (f.src !== 'taco' ? 2 : 0) - t.length / 40 - (f.name.split(',').length - 1);
  };
  return hits.sort((a, b) => score(b) - score(a)).slice(0, limit);
}

export const r1 = (v: number) => Math.round(v * 10) / 10;
export const dec = (v: number) => String(r1(v)).replace('.', ',');

// Nome curto do dia a dia (chips e prato); o nome completo da TACO aparece ao escolher.
const SHORT: Record<string, string> = {
  t3: 'Arroz branco', t561: 'Feijão carioca', t410: 'Frango grelhado', t377: 'Bife de patinho', t326: 'Carne moída', t78: 'Alface',
  t157: 'Tomate', t88: 'Batata-doce', t91: 'Batata cozida', t100: 'Brócolis', t471: 'Café', t53: 'Pão francês', t488: 'Ovo cozido',
  t490: 'Ovo frito', t463: 'Mussarela', t461: 'Queijo minas', t261: 'Manteiga', t182: 'Banana prata', t222: 'Maçã', t448: 'Iogurte natural',
  t239: 'Morango', t7: 'Aveia', t140: 'Pão de queijo', t226: 'Mamão papaia', t110: 'Cenoura', t260: 'Azeite', t533: 'Cuscuz'
};
export const label = (f: Food) => SHORT[f.id] || f.name.split(',').map(x => x.trim()).filter(x => !/^(tipo \d|sem gordura|com sal|cru[a]?)$/i.test(x)).join(' ');

const plural = (unit: string, amt: number) =>
  amt <= 1 || unit.startsWith('meia') ? unit : unit.replace(/^(\S+)/, w => (/[rl]$/.test(w) ? w + 'es' : /[aeiouéá]$/.test(w) ? w + 's' : w));

export function makeItem(f: Food, amt: number, unitIdx: number): FoodItem {
  const u = f.units[Math.min(unitIdx, f.units.length - 1)];
  const g = amt * u.g;
  return { id: Math.random().toString(36).slice(2, 10), fid: f.id, name: label(f), amt, unit: u.l, g: Math.round(g), kcal: Math.round((g * f.k) / 100), p: r1((g * f.p) / 100) };
}
export const qtyTxt = (it: FoodItem, liquid = false) =>
  it.unit === 'g' || it.unit === 'ml' ? it.g + ' ' + it.unit : dec(it.amt) + ' ' + plural(it.unit, it.amt) + ' (' + it.g + (liquid ? ' ml' : ' g') + ')';

export const MEALS: MealDef[] = [
  { id: 'cafe', name: 'Café da manhã', short: 'café da manhã', time: '08:00', from: 0, sugg: ['t471', 't53', 't488', 't463', 't261', 't182', 'x-leite', 'x-iogg'] },
  { id: 'lm', name: 'Lanche da manhã', short: 'lanche da manhã', time: '10:00', from: 9.5, snack: true, sugg: ['t182', 't222', 't448', 'x-iogg', 't239', 't7'] },
  { id: 'alm', name: 'Almoço', short: 'almoço', time: '12:30', from: 11.5, sugg: ['t3', 't561', 't410', 't377', 't78', 't157', 't88', 't100'] },
  { id: 'lt', name: 'Lanche da tarde', short: 'lanche da tarde', time: '16:00', from: 15, snack: true, sugg: ['t448', 'x-gran', 't53', 't461', 't182', 't140', 'x-whey'] },
  { id: 'jan', name: 'Jantar', short: 'jantar', time: '20:00', from: 18.5, sugg: ['t488', 'x-pform', 'x-tap', 't78', 't157', 't3', 't561', 't410'] }
];
export const mealAt = (hour: number): MealId => [...MEALS].reverse().find(m => hour >= m.from)!.id;

/** "Bateu fome?": lanches prontos que cabem no que sobra do dia. [alimento, quantidade, índice da medida] */
export const COMBOS: { label: string; parts: [string, number, number][] }[] = [
  { label: '1 banana + 1 iogurte natural', parts: [['t182', 1, 1], ['t448', 1, 1]] },
  { label: 'Iogurte grego + 6 morangos', parts: [['x-iogg', 1, 1], ['t239', 6, 1]] },
  { label: '1 maçã', parts: [['t222', 1, 1]] },
  { label: '2 ovos cozidos', parts: [['t488', 2, 1]] },
  { label: 'Iogurte + 2 colheres de granola', parts: [['t448', 1, 1], ['x-gran', 2, 1]] },
  { label: '1 scoop de whey com água', parts: [['x-whey', 1, 1]] },
  { label: 'Meio pão francês com requeijão', parts: [['t53', 0.5, 1], ['x-req', 0.5, 1]] }
];

// ---------- metas
export const proteinGoal = (kg: number) => Math.round(1.6 * kg);
/** 35 ml por kg, arredondado, + 500 ml pelo treino. */
export const waterGoal = (kg: number) => Math.round((35 * kg) / 100) * 100 + 500;

/** Alimento cadastrado a partir do rótulo: valores da porção → por 100 g. */
export function customFood(name: string, portionName: string, portionG: number, kcal: number, prot: number, liquid: boolean): Food {
  const f = 100 / portionG;
  const base: Unit = { l: liquid ? 'ml' : 'g', g: 1 };
  const units = portionName.trim() ? [base, { l: portionName.trim(), g: portionG }] : [base];
  return { id: 'c' + Date.now().toString(36), name: name.trim(), k: Math.round(kcal * f), p: r1(prot * f), units, liquid, src: 'meu' };
}
