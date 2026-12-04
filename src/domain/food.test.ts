import { describe, expect, it } from 'vitest';
import { COMBOS, FOODS, MEALS, customFood, makeItem, mealAt, proteinGoal, qtyTxt, searchFoods, suggestPortion, waterGoal } from './food';

const byId = (id: string) => FOODS.find(f => f.id === id)!;

describe('comida', () => {
  it('TACO carregada com valores oficiais', () => {
    expect(FOODS.length).toBeGreaterThan(590);
    expect(byId('t3')).toMatchObject({ name: 'Arroz, tipo 1, cozido', k: 128, p: 2.5 });
    expect(byId('t410')).toMatchObject({ k: 159, p: 32 });
    expect(byId('t471').liquid).toBe(true);
    expect(byId('t3').liquid).toBe(false);
  });
  it('todo id usado em sugestões e lanches existe', () => {
    for (const m of MEALS) for (const id of m.sugg) expect(byId(id), id).toBeTruthy();
    for (const c of COMBOS) for (const [id, , u] of c.parts) expect(byId(id).units[u], id).toBeTruthy();
  });
  it('busca pelo nome do dia a dia', () => {
    expect(searchFoods('arroz branco', FOODS)[0].id).toBe('t3');
    expect(searchFoods('frango grelhado', FOODS)[0].id).toBe('t410');
    expect(searchFoods('pao frances', FOODS)[0].id).toBe('t53');
    expect(searchFoods('whey', FOODS)[0].id).toBe('x-whey');
    // nomes do dia a dia
    const top = (q: string) => searchFoods(q, FOODS)[0].id;
    expect(top('batata frita air fryer')).toBe('x-bfair');
    expect(top('batata congelada air')).toBe('x-bfcong');
    expect(top('nescau')).toBe('t491');
    expect(top('sucrilhos')).toBe('t26');
    expect(top('pizza calabresa')).toBe('x-pzcal');
    expect(top('iogurte garrafa zero')).toBe('x-ioggarz');
    expect(top('romeu')).toBe('x-romeu');
    expect(top('frango cozido')).toBe('t408');
    expect(top('acem')).toBe('t328');
    expect(searchFoods('pirao', FOODS).map(f => f.id)).toEqual(expect.arrayContaining(['x-piraog', 'x-piraoc']));
    expect(searchFoods('feijão', FOODS)[0].name).toMatch(/^Feijão/);
  });
  it('o que mais usa sobe', () => {
    const top = searchFoods('banana', FOODS, { t178: 5 })[0];
    expect(top.id).toBe('t178');
  });
  it('quantidade em medida caseira', () => {
    const it1 = makeItem(byId('t3'), 3, 1); // 3 colheres de servir
    expect(it1).toMatchObject({ g: 135, kcal: 173, p: 3.4 });
    expect(qtyTxt(it1)).toBe('3 colheres de servir (135 g)');
    expect(it1.name).toBe('Arroz branco');
    expect(qtyTxt(makeItem(byId('t53'), 2, 1))).toBe('2 unidades (100 g)');
    expect(qtyTxt(makeItem(byId('t226'), 2, 1))).toBe('2 meia unidade (300 g)');
    expect(qtyTxt(makeItem(byId('t3'), 100, 0))).toBe('100 g');
  });
  it('metas e refeição pela hora', () => {
    expect(proteinGoal(60)).toBe(96);
    expect(waterGoal(60)).toBe(2600);
    expect(mealAt(7)).toBe('cafe');
    expect(mealAt(13)).toBe('alm');
    expect(mealAt(21)).toBe('jan');
  });
  it('cadastro pelo rótulo converte para 100 g', () => {
    const f = customFood('Barra de proteína', 'barra', 45, 180, 15, false);
    expect(f).toMatchObject({ k: 400, p: 33.3, src: 'meu' });
    expect(makeItem(f, 1, 1)).toMatchObject({ kcal: 180, p: 15 });
  });
});

describe('porção sugerida', () => {
  const byId = (id: string) => FOODS.find(f => f.id === id);
  const f = (id: string) => byId(id)!;
  it('almoço de 1.500 kcal: arroz, feijão, frango e legumes', () => {
    expect(suggestPortion(f('t3'), 'alm', 1500, [], byId)?.g).toBe(100);
    expect(suggestPortion(f('t561'), 'alm', 1500, [], byId)?.g).toBe(100);
    const fr = suggestPortion(f('t410'), 'alm', 1500, [], byId)!.g;
    expect(fr).toBeGreaterThanOrEqual(100); expect(fr).toBeLessThanOrEqual(120);
    expect(suggestPortion(f('t100'), 'alm', 1500, [], byId)?.why).toMatch(/à vontade/);
  });
  it('desconta o que já está no prato', () => {
    const arroz = makeItem(f('t3'), 100, 0);
    expect(suggestPortion(f('x-mac'), 'alm', 1500, [arroz], byId)?.g).toBe(0);
    const pouco = makeItem(f('t3'), 40, 0);
    expect(suggestPortion(f('x-mac'), 'alm', 1500, [pouco], byId)!.g).toBeGreaterThan(0);
  });
  it('sem papel claro no prato, não sugere', () => {
    expect(suggestPortion(f('x-pzcal'), 'alm', 1500, [], byId)).toBeNull();
    expect(suggestPortion(f('x-brig'), 'lt', 1500, [], byId)).toBeNull();
  });
});

it('café: xícara, cafezinho e com açúcar', () => {
  const r = searchFoods('cafe', FOODS).map(f => f.id);
  for (const id of ['x-cafes', 'x-cafea', 'x-cafel', 'x-cafela']) expect(r).toContain(id);
  expect(searchFoods('cafe sem acucar', FOODS)[0].id).toBe('x-cafes');
  expect(searchFoods('cafe com acucar', FOODS)[0].id).toBe('x-cafea');
  expect(FOODS.find(f => f.id === 't471')!.units.map(u => u.l)).toEqual(['ml', 'xícara', 'cafezinho', 'caneca']);
});
