import { describe, expect, it } from 'vitest';
import { dayLevel, kcalFromLean, kcalFromBody, kcalCalc, trend, weekSummary } from './progress';
import type { Workout } from './workout';

const wk = (entries: Workout['entries']): Workout => ({ date: '2026-12-04', week: 0, sessions: [], mode: 'plano', entries, finished: false, updatedAt: 0 });

describe('progresso', () => {
  it('nível do dia', () => {
    expect(dayLevel(undefined)).toBe(0);
    expect(dayLevel(wk([{ id: 'c', kind: 'cardio', ck: 'free', done: true, sec: 600 }]))).toBe(1);
    const full = wk(Array.from({ length: 7 }, (_, i) => ({ id: 'b' + i, kind: 'block' as const, done: [true, true, true], feel: {}, over: {} })));
    expect(dayLevel(full)).toBe(4);
  });
  it('tendência suaviza', () => {
    const t = trend([{ date: 'a', kg: 66 }, { date: 'b', kg: 65 }, { date: 'c', kg: 67 }]);
    expect(t[2].avg).toBeCloseTo(66);
  });
  it('meta pela massa magra', () => {
    expect(kcalFromLean(45)).toEqual({ bmr: 1342, goal: 1400 });
  });
  it('meta sem bioimpedância usa peso, altura e idade', () => {
    expect(kcalFromBody(70, 165, 35)).toEqual({ bmr: 1395, goal: 1450 });
    expect(kcalCalc(70, 165, 35)?.by).toBe('dados');
    expect(kcalCalc(70, 165, 35, 45)?.by).toBe('bio');
    expect(kcalCalc(70, 0, 35)).toBeNull();
    // nunca abaixo de 1.200 nem do gasto em repouso
    expect(kcalFromBody(48, 150, 60).goal).toBeGreaterThanOrEqual(1200);
  });
  it('resumo da semana escolhe uma dica', () => {
    const items = (p: number) => [{ id: 'x', fid: 't1', name: 'x', amt: 1, unit: 'g', g: 100, kcal: 1400, p }];
    const s = weekSummary({
      trainDone: 4, trainGoal: 5, pGoal: 96, wGoal: 2600, kcalGoal: 1500,
      food: ['1', '2', '3', '4'].map(d => ({ date: d, items: items(60) })),
      water: [{ date: '1', ml: 2500 }], weights: [{ date: '1', kg: 65 }, { date: '2', kg: 64.6 }]
    });
    expect(s.rows[0]).toEqual(['Treinos', '4 de 5']);
    expect(s.rows.find(r => r[0] === 'Proteína (média)')![1]).toBe('60 g de 96');
    expect(s.tip).toMatch(/proteína ficou abaixo da meta em 4 de 4/);
  });
});
