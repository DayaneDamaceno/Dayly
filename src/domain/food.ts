import taco from '../data/taco.json';

export interface Unit { l: string; g: number }
/** Valores por 100 g (ou 100 ml para líquidos). */
export interface Food { id: string; name: string; k: number; p: number; c?: number; f?: number; units: Unit[]; liquid: boolean; src: 'taco' | 'rotulo' | 'meu'; alias?: string; cat?: number }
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
  495: [{ l: 'quadradinho', g: 5 }], 471: [{ l: 'xícara', g: 100 }, { l: 'cafezinho', g: 50 }, { l: 'caneca', g: 240 }], 480: [{ l: 'lata', g: 350 }], 481: [{ l: 'lata', g: 350 }],
  277: [{ l: 'colher de sopa', g: 20 }], 398: [{ l: 'coxa', g: 70 }],
  93: [{ l: 'porção', g: 100 }], 408: [{ l: 'filé', g: 100 }, { l: 'colher de sopa (desfiado)', g: 25 }], 393: [{ l: 'pedaço', g: 100 }],
  328: [{ l: 'pedaço', g: 80 }], 26: [{ l: 'xícara', g: 30 }, { l: 'tigela', g: 45 }], 491: [{ l: 'colher de sopa', g: 10 }],
  455: [{ l: 'caixinha', g: 200 }], 198: [{ l: 'fatia', g: 40 }], 167: [{ l: 'tigela', g: 300 }], 168: [{ l: 'tigela', g: 300 }],
  540: [{ l: 'concha', g: 220 }], 56: [{ l: 'unidade', g: 80 }], 58: [{ l: 'unidade', g: 80 }], 474: [{ l: 'lata', g: 350 }],
  1: [{ l: 'colher de servir', g: 45 }], 442: [{ l: 'unidade', g: 70 }], 386: [{ l: 'unidade', g: 70 }], 383: [{ l: 'fatia', g: 100 }]
};
// Para a busca achar pelo nome do dia a dia.
const ALIAS: Record<number, string> = {
  3: 'arroz branco', 561: 'feijao', 410: 'frango grelhado peito', 377: 'bife carne grelhada', 326: 'carne moida', 488: 'ovo cozido',
  490: 'ovo frito', 53: 'pao frances paozinho', 471: 'cafe preto coado', 463: 'mussarela queijo', 261: 'manteiga', 222: 'maca',
  182: 'banana', 226: 'mamao', 215: 'suco de laranja', 480: 'coca refri', 481: 'guarana refri', 88: 'batata doce', 7: 'aveia',
  93: 'batata frita caseira no oleo', 408: 'frango cozido desfiado peito', 393: 'galinha caipira frango caipira cozido', 328: 'acem carne de panela cozida',
  26: 'sucrilhos cereal de milho acucarado flocos', 25: 'corn flakes cereal sem acucar', 491: 'nescau toddy achocolatado em po',
  455: 'toddynho achocolatado pronto', 198: 'goiabada', 167: 'acai na tigela com guarana', 168: 'acai puro polpa',
  448: 'iogurte natural integral', 449: 'iogurte natural desnatado', 461: 'queijo minas frescal', 474: 'cerveja', 1: 'arroz integral'
};

// Fora da TACO (ou sem valor nela): médias de rótulos e de receitas caseiras. Bom conferir com o seu.
const X = (id: string, name: string, k: number, p: number, units: Unit[], alias = '', liquid = false): Food =>
  ({ id: 'x-' + id, name, k, p, units: [{ l: liquid ? 'ml' : 'g', g: 1 }, ...units], liquid, src: 'rotulo', alias });
const EXTRAS: Food[] = [
  X('leite', 'Leite integral (caixinha)', 60, 3, [{ l: 'copo', g: 200 }], '', true),
  X('leited', 'Leite desnatado (caixinha)', 34, 3.1, [{ l: 'copo', g: 200 }], '', true),
  X('whey', 'Whey protein concentrado', 400, 77, [{ l: 'scoop', g: 30 }]),
  X('iogg', 'Iogurte grego tradicional', 120, 5, [{ l: 'pote', g: 100 }]),
  X('peru', 'Peito de peru defumado', 100, 17, [{ l: 'fatia', g: 15 }]),
  X('gran', 'Granola tradicional', 420, 9, [{ l: 'colher de sopa', g: 12 }]),
  X('tap', 'Tapioca (goma hidratada)', 240, 0, [{ l: 'colher de sopa', g: 20 }, { l: 'tapioca média (só a massa)', g: 60 }], 'tapioca beiju'),
  X('pform', 'Pão de forma tradicional', 260, 9, [{ l: 'fatia', g: 25 }]),
  X('mac', 'Macarrão cozido', 158, 5.8, [{ l: 'pegador', g: 110 }]),
  X('tila', 'Tilápia grelhada', 128, 26, [{ l: 'filé', g: 120 }]),
  X('req', 'Requeijão cremoso', 260, 9, [{ l: 'colher de sopa', g: 30 }]),
  // batata frita: o óleo é o que muda tudo
  X('bfair', 'Batata frita caseira na air fryer', 135, 3, [{ l: 'porção', g: 100 }], 'batata frita airfryer air fry caseira crua cortada'),
  X('bfcong', 'Batata pré-frita congelada na air fryer', 180, 2.5, [{ l: 'porção', g: 100 }], 'batata frita congelada pacote airfryer air fry forno'),
  X('bfcongo', 'Batata pré-frita congelada frita no óleo', 280, 3.4, [{ l: 'porção', g: 100 }], 'batata frita congelada pacote oleo'),
  X('bflanch', 'Batata frita de lanchonete', 312, 3.4, [{ l: 'porção média', g: 110 }], 'batata frita fast food lanchonete'),
  // iogurtes
  X('iogcop', 'Iogurte de copinho com sabor', 88, 2.8, [{ l: 'copinho', g: 100 }], 'iogurte copinho polpa morango'),
  X('ioggar', 'Iogurte de garrafa integral com sabor', 78, 2.7, [{ l: 'copo', g: 200 }], 'iogurte garrafa litro integral', true),
  X('ioggarz', 'Iogurte de garrafa zero açúcar', 38, 3.3, [{ l: 'copo', g: 200 }], 'iogurte garrafa zero desnatado light', true),
  X('ioggz', 'Iogurte grego zero açúcar', 65, 6.5, [{ l: 'pote', g: 100 }], 'iogurte grego zero light'),
  X('blac', 'Bebida láctea com sabor', 70, 2, [{ l: 'copo', g: 200 }], 'iogurte bebida lactea garrafa', true),
  // pizza (fatia de pizza grande, 8 pedaços)
  X('pzmus', 'Pizza de mussarela', 266, 11.4, [{ l: 'fatia', g: 110 }], 'pizza queijo'),
  X('pzcal', 'Pizza de calabresa', 280, 11, [{ l: 'fatia', g: 110 }], 'pizza calabresa'),
  X('pzport', 'Pizza portuguesa', 250, 11, [{ l: 'fatia', g: 120 }], 'pizza portuguesa'),
  X('pzfran', 'Pizza de frango com catupiry', 265, 13, [{ l: 'fatia', g: 115 }], 'pizza frango catupiry requeijao'),
  X('pzmarg', 'Pizza margherita', 240, 10, [{ l: 'fatia', g: 105 }], 'pizza marguerita margarita'),
  X('pz4q', 'Pizza quatro queijos', 300, 13, [{ l: 'fatia', g: 110 }], 'pizza 4 queijos'),
  X('pzcost', 'Pizza de costela com barbecue', 280, 13, [{ l: 'fatia', g: 120 }], 'pizza costela barbecue bbq'),
  // caseiros do dia a dia
  X('piraog', 'Pirão de galinha caipira', 90, 2.5, [{ l: 'concha', g: 150 }], 'pirao galinha frango caipira'),
  X('piraoc', 'Pirão de carne (acém)', 95, 3, [{ l: 'concha', g: 150 }], 'pirao carne'),
  X('strog', 'Strogonoff de frango', 160, 12, [{ l: 'concha', g: 130 }], 'estrogonofe strogonoff'),
  X('ovomex', 'Ovo mexido', 180, 12, [{ l: 'ovo', g: 55 }], 'ovo mexido'),
  X('lingt', 'Linguiça toscana grelhada', 300, 17, [{ l: 'gomo', g: 80 }], 'linguica toscana churrasco'),
  X('salsi', 'Salsicha', 250, 12, [{ l: 'unidade', g: 50 }], 'salsicha hot dog cachorro quente'),
  X('bacon', 'Bacon frito', 540, 37, [{ l: 'fatia', g: 8 }], 'bacon'),
  X('misto', 'Misto quente', 280, 14, [{ l: 'unidade', g: 110 }], 'misto quente sanduiche presunto queijo'),
  X('esfiha', 'Esfiha de carne', 250, 10, [{ l: 'unidade', g: 70 }], 'esfirra esfiha'),
  X('romeu', 'Romeu e Julieta (goiabada com queijo minas)', 267, 7.8, [{ l: 'porção (1 fatia de cada)', g: 70 }], 'romeu e julieta goiabada queijo'),
  X('cafes', 'Café sem açúcar', 9, 0.7, [{ l: 'xícara', g: 100 }, { l: 'cafezinho', g: 50 }, { l: 'caneca', g: 240 }], 'cafe preto coado puro sem acucar adocante', true),
  X('cafel', 'Café com leite sem açúcar', 33, 1.7, [{ l: 'xícara', g: 180 }, { l: 'caneca', g: 300 }], 'cafe com leite pingado sem acucar', true),
  // café com leite com 1 colher de chá de açúcar (5 g) por xícara de 180 ml
  X('cafela', 'Café com leite com açúcar', 44, 1.7, [{ l: 'xícara', g: 180 }, { l: 'caneca', g: 300 }], 'cafe com leite pingado adocado acucar', true),
  // café coado com 1 colher de chá de açúcar (5 g) por cafezinho de 50 ml
  X('cafea', 'Café com açúcar', 47, 0.7, [{ l: 'xícara', g: 100 }, { l: 'cafezinho', g: 50 }, { l: 'caneca', g: 240 }], 'cafe preto adocado com acucar coado', true),
  X('sgoi', 'Suco de goiaba natural sem açúcar', 20, 0.3, [{ l: 'copo', g: 250 }], 'suco goiaba', true),
  X('sgoia', 'Suco de goiaba natural com açúcar', 40, 0.3, [{ l: 'copo', g: 250 }], 'suco goiaba adocado acucar', true),
  X('sgoin', 'Néctar de goiaba (caixinha)', 52, 0.2, [{ l: 'copo', g: 250 }], 'suco goiaba caixinha nectar', true),
  X('brig', 'Brigadeiro', 440, 4, [{ l: 'unidade', g: 20 }], 'brigadeiro doce'),
  X('pudim', 'Pudim de leite', 260, 6, [{ l: 'fatia', g: 100 }], 'pudim'),
  X('ddl', 'Doce de leite', 315, 6.5, [{ l: 'colher de sopa', g: 20 }], 'doce de leite'),
  X('sorv', 'Sorvete de massa', 200, 3.5, [{ l: 'bola', g: 60 }], 'sorvete'),
  X('acucar', 'Açúcar para adoçar', 387, 0, [{ l: 'colher de chá', g: 5 }], 'acucar adocar')
];

const BEBIDAS = (taco.cats as string[]).findIndex(c => c.startsWith('Bebidas'));
const isLiquid = (cat: number, name: string) => cat === BEBIDAS || /\bsuco\b|^leite, de vaca(?!.*p[oó])|^caf[eé], infus/i.test(name);

export const FOODS: Food[] = (taco.foods as [number, string, number, number, number, number, number][]).map(([id, name, cat, k, p, c, f]): Food => {
  const liquid = isLiquid(cat, name);
  return { id: 't' + id, name, k, p, c, f, cat, liquid, src: 'taco' as const, units: [{ l: liquid ? 'ml' : 'g', g: 1 }, ...(U[id] || [])] };
}).concat(EXTRAS);

export const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const aliasOf = (f: Food) => (f.src === 'taco' ? ALIAS[+f.id.slice(1)] : f.alias) || '';
const searchText = new Map(FOODS.map(f => [f.id, norm(f.name.replace(/,/g, ' ') + ' ' + aliasOf(f))]));
const aliasText = new Map(FOODS.filter(f => aliasOf(f)).map(f => [f.id, norm(aliasOf(f))]));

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
  { label: 'Meio pão francês com requeijão', parts: [['t53', 0.5, 1], ['x-req', 0.5, 1]] },
  { label: 'Romeu e Julieta (1 fatia de cada)', parts: [['x-romeu', 1, 1]] }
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

// ================= porção sugerida =================
/** Papel no prato: base de carboidrato, feijão, proteína ("mistura"), legumes/verduras, fruta. */
export type Role = 'carbo' | 'feijao' | 'prot' | 'veg' | 'fruta';
const ROLE_X: Record<string, Role> = {
  'x-tap': 'carbo', 'x-pform': 'carbo', 'x-mac': 'carbo', 'x-bfair': 'carbo', 'x-bfcong': 'carbo', 'x-bfcongo': 'carbo', 'x-bflanch': 'carbo',
  'x-gran': 'carbo', 'x-piraog': 'carbo', 'x-piraoc': 'carbo',
  'x-whey': 'prot', 'x-iogg': 'prot', 'x-ioggz': 'prot', 'x-ioggarz': 'prot', 'x-peru': 'prot', 'x-tila': 'prot', 'x-strog': 'prot', 'x-ovomex': 'prot', 'x-lingt': 'prot'
};
const CARBO_RX = /^(batata|mandioca|aipim|inhame|car[aá]|mandioquinha|polenta|pur[eê]|cuscuz|farofa|tapioca|macarr|pir[aã]o|arroz|bai[aã]o)/i;
export function roleOf(f: Food): Role | null {
  if (f.src !== 'taco') return ROLE_X[f.id] || null;
  const n = f.name, c = (taco.cats as string[])[f.cat ?? -1] || '';
  if (CARBO_RX.test(n)) return 'carbo';
  if (/^feij|^lentilha|^gr[aã]o-de-bico|^ervilha/i.test(n)) return 'feijao';
  if (/biscoito|bolo|torta|bolacha|salgad|pipoca|barra|pizza|doce|creme/i.test(n)) return null;
  if (c.startsWith('Cereais')) return 'carbo';
  if (c.startsWith('Leguminosas')) return 'feijao';
  if (c.startsWith('Verduras')) return 'veg';
  if (c.startsWith('Frutas')) return /suco|doce|geleia|goiabada|polpa/i.test(n) ? null : 'fruta';
  if (c.startsWith('Carnes') || c.startsWith('Pescados') || c.startsWith('Ovos')) return 'prot';
  if (c.startsWith('Leite')) return /iogurte|queijo|ricota|requeij/i.test(n) ? 'prot' : null;
  if (c.startsWith('Alimentos preparados')) return /salada|legume|refogad/i.test(n) ? 'veg' : 'prot';
  return null;
}
/** Quanto da meta do dia vai para cada refeição. */
export const MEAL_SHARE: Record<MealId, number> = { cafe: 0.22, lm: 0.08, alm: 0.33, lt: 0.12, jan: 0.25 };
/** Dentro da refeição: quanto cabe de cada papel (prato do almoço/jantar = ¼ carbo + feijão, ⅓ proteína, legumes à vontade). */
const ROLE_SHARE: Record<'main' | 'cafe' | 'snack', Partial<Record<Role, number>>> = {
  main: { carbo: 0.25, feijao: 0.15, prot: 0.35, veg: 0.1, fruta: 0.1 },
  cafe: { carbo: 0.4, prot: 0.35, fruta: 0.25 },
  snack: { carbo: 0.4, prot: 0.5, fruta: 0.5 }
};
const ROLE_NAME: Record<Role, string> = { carbo: 'carboidrato', feijao: 'feijão', prot: 'proteína', veg: 'legumes', fruta: 'fruta' };
export interface Portion { g: number; kcal: number; unit?: string; why: string; mealKcal: number; mealNow: number }

/**
 * Porção de referência para este alimento nesta refeição: a parte da meta que cabe ao papel dele no prato,
 * descontando o que já tem do mesmo papel. É uma referência, não uma regra.
 */
export function suggestPortion(f: Food, meal: MealId, goal: number, items: FoodItem[], byId: (id: string) => Food | undefined): Portion | null {
  const role = roleOf(f);
  const mealKcal = Math.round((goal * MEAL_SHARE[meal]) / 10) * 10;
  const mealNow = items.reduce((a, b) => a + b.kcal, 0);
  const kind = meal === 'alm' || meal === 'jan' ? 'main' : meal === 'cafe' ? 'cafe' : 'snack';
  const share = role ? ROLE_SHARE[kind][role] : undefined;
  if (!role || !share || f.k <= 0) return null;
  const u = f.liquid ? ' ml' : ' g';
  const unitOf = (g: number) => {
    const x = f.units.find(v => v.g > 1);
    if (!x) return undefined;
    const q = Math.round((g / x.g) * 2) / 2;
    return q >= 0.5 && q <= 4 ? '≈ ' + dec(q) + ' ' + plural(x.l, q) : undefined;
  };
  if (role === 'veg') {
    const g = 100;
    return { g, kcal: Math.round(f.k), unit: unitOf(g), why: 'Legumes e verduras: à vontade. 100' + u + ' é uma boa referência.', mealKcal, mealNow };
  }
  const budget = mealKcal * share;
  const same = items.filter(it => { const x = byId(it.fid); return x && roleOf(x) === role; }).reduce((a, b) => a + b.kcal, 0);
  const rem = budget - same;
  const raw = (rem * 100) / f.k;
  const step = raw < 60 ? 5 : 10;
  const g = Math.max(0, Math.round(raw / step) * step);
  if (rem < budget * 0.25 || g < 10) {
    return { g: 0, kcal: 0, why: 'Já tem ' + ROLE_NAME[role] + ' suficiente neste prato. Se quiser, vá de pouquinho.', mealKcal, mealNow };
  }
  const why = same > 0 ? 'Descontando o ' + ROLE_NAME[role] + ' que já está no prato.'
    : role === 'prot' && kind === 'main' ? 'A proteína é a parte maior do prato: ajuda a segurar a fome.'
    : role === 'carbo' && kind === 'main' ? 'Arroz, macarrão, batata e cia. dividem essa parte. Com feijão junto, fica completo.'
    : 'Referência pela sua meta do dia.';
  return { g, kcal: Math.round((g * f.k) / 100), unit: unitOf(g), why, mealKcal, mealNow };
}
