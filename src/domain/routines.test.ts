import { describe, expect, it } from 'vitest';
import { LIB } from './plan';
import { fromSession, libIndex, newItem, routineEntries } from './routines';
import { DEFAULT_EQUIP } from './plan';
import { blockOf } from './workout';

describe('treinos próprios', () => {
  it('a biblioteca inclui os exercícios do plano', () => {
    for (const n of ['Agachamento hack', 'Mesa flexora', 'Cadeira abdutora', 'Supino reto', 'Remada curvada supinada com halteres']) expect(libIndex(n)).toBeGreaterThanOrEqual(0);
    expect(new Set(LIB.map(x => x.n)).size).toBe(LIB.length);
  });
  it('copia o treino B do plano com as trocas pelos aparelhos', () => {
    const items = fromSession('B', 0, DEFAULT_EQUIP);
    expect(items.length).toBeGreaterThanOrEqual(5);
    expect(items.every(i => i.sets === 3 && i.reps === 15)).toBe(true);
    expect(items.some(i => i.n === 'Agachamento hack')).toBe(false); // prédio não tem hack
  });
  it('monta as séries, reps e descanso escolhidos', () => {
    const sup = newItem(libIndex('Supino com halteres'));
    const r = { id: 'r1', name: 'Teste', updatedAt: 0, items: [{ ...sup, sets: 4, reps: 8, rest: 120 }, { n: 'Esteira', sets: 1, reps: 15, rest: 0 }, { n: 'Sumiu', sets: 3, reps: 10, rest: 60 }] };
    const es = routineEntries(r, 1);
    expect(es).toHaveLength(2);
    const b = es[0];
    if (b.kind !== 'block') throw new Error('bloco');
    expect(b.done).toHaveLength(4);
    const v = blockOf(b, 0, DEFAULT_EQUIP);
    expect(v.reps).toBe(8); expect(v.rest).toBe(120);
    expect(es[1]).toMatchObject({ kind: 'cardio', dur: 15 });
  });
});
