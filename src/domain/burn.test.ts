import { describe, expect, it } from 'vitest';
import { dayBalance, sessionsBurn, workoutBurn } from './burn';
import { buildEntries, type Entry } from './workout';

const c = { w: 0, kg: 60, z1: 5, z3: 7.5, machine: 'esteira' as const };

describe('gasto do treino', () => {
  it('previsões plausíveis para 60 kg', () => {
    const b = sessionsBurn(['B'], 'plano', c), a = sessionsBurn(['A', 'R1'], 'plano', c), r = sessionsBurn(['R1'], 'plano', c);
    expect(b).toBeGreaterThan(100); expect(b).toBeLessThan(250);
    expect(r).toBeGreaterThan(80); expect(r).toBeLessThan(200);
    expect(a).toBeGreaterThan(r);
    expect(b % 5).toBe(0);
    expect(sessionsBurn([], 'plano', c)).toBe(0);
    expect(sessionsBurn([], 'leve', c)).toBeGreaterThan(50);
  });
  it('feito cresce com as séries marcadas', () => {
    const e = buildEntries(['B'], 'plano', 0);
    expect(workoutBurn(e, c).done).toBe(0);
    const half = e.map((x, i) => (x.kind === 'block' && i < 3 ? { ...x, done: [true, true, true] } : x.kind === 'warm' ? { ...x, done: true } : x)) as Entry[];
    const all = e.map(x => (x.kind === 'block' ? { ...x, done: [true, true, true] } : { ...x, done: true })) as Entry[];
    const h = workoutBurn(half, c).done, f = workoutBurn(all, c);
    expect(h).toBeGreaterThan(0); expect(f.done).toBeGreaterThan(h);
    expect(Math.abs(f.done - f.plan)).toBeLessThanOrEqual(3);
  });
  it('cardio feito pela metade conta a metade', () => {
    const [r] = buildEntries(['R1'], 'plano', 0) as Extract<Entry, { kind: 'cardio' }>[];
    const full = workoutBurn([{ ...r, done: true }], c).done, part = workoutBurn([{ ...r, done: true, sec: 600 }], c).done;
    expect(part).toBeLessThan(full); expect(part).toBeGreaterThan(0);
  });
  it('saldo do dia', () => {
    expect(dayBalance(1500, 1200, 0)).toMatchObject({ balance: 300, state: 'ok' });
    expect(dayBalance(1500, 1600, 300)).toMatchObject({ balance: 200, over: 100, state: 'covered' });
    expect(dayBalance(1500, 1900, 300)).toMatchObject({ balance: -100, state: 'over' });
  });
});
