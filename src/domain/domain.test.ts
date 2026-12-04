import { describe, expect, it } from 'vitest';
import { nextLoad, loadTxt } from './progression';
import { EX, run, session, REPS } from './plan';
import { weekIndex, defaultWeek, findPending, fitLater, doToday, skip } from './schedule';
import { buildEntries, blockOf, resolveEx, currentLoad, weekSwaps } from './workout';
import { EQUIP } from './plan';
import { DEFAULT_EQUIP } from './plan';

describe('progressão de carga', () => {
  it('leve sobe e nunca fica igual', () => {
    expect(nextLoad(EX.cruc, 5, 15, 'leve', 12)).toBe(6);
    expect(nextLoad(EX.cruc, 5, 12, 'leve', 12)).toBeGreaterThan(5);
  });
  it('pesado não aumenta', () => {
    expect(nextLoad(EX.elat, 3, 15, 'pesado', 12)).toBeLessThanOrEqual(3);
  });
  it('respeita o passo do aparelho', () => {
    const v = nextLoad(EX.rbaixa, 25, 15, 'ok', 12);
    expect((v / 2.5) % 1).toBe(0);
  });
  it('limita a ±15%', () => {
    expect(nextLoad(EX.martelo, 10, 15, 'leve', 8)).toBe(11);
    expect(nextLoad(EX.leg, 20, 15, 'leve', 8)).toBe(25); // aparelho de 5 em 5: sobe 1 passo
  });
  it('graviton: leve = menos ajuda', () => {
    expect(nextLoad(EX.graviton, 45, 10, 'leve', 10)).toBeLessThan(45);
  });
  it('texto da carga', () => {
    expect(loadTxt(EX.cruc, 5)).toBe('5 kg cada halter');
    expect(loadTxt(EX.ext, 27.5)).toBe('27,5 kg');
    expect(loadTxt(EX.graviton, 40)).toBe('40 kg de ajuda');
  });
});

describe('plano', () => {
  it('semana 1 A tem aquecimento + 4 blocos com descanso certo', () => {
    const s = session('A', 0);
    expect(s.map(b => b.t)).toEqual(['warm', 'bi', 'meta', 'bi', 'meta']);
    expect(s.map(b => b.rest)).toEqual([60, 90, 45, 90, 45]);
  });
  it('drop-set da flexora só na semana 5 da etapa 2', () => {
    expect(session('B', 4)[4].t).toBe('drop');
    expect(session('B', 5)[4].t).toBe('meta');
  });
  it('corridas', () => {
    expect(run('R1', 0).n).toBe(7);
    expect(run('R2', 6).n).toBe(7);
    expect(run('R1', 11).n).toBe(5);
    expect(run('R3', 11).prova).toBe(true);
  });
  it('reps por semana', () => expect(REPS).toHaveLength(12));
});

describe('agenda', () => {
  it('índice da semana', () => {
    expect(weekIndex('2026-11-30', '2026-12-03')).toBe(0);
    expect(weekIndex('2026-11-30', '2026-12-07')).toBe(1);
    expect(weekIndex('2026-11-30', '2026-11-20')).toBeNull();
    expect(weekIndex('2026-11-30', '2027-06-01')).toBe(11);
  });
  it('pendência e opções', () => {
    const ws = defaultWeek();
    expect(findPending(ws, 3, new Set())).toBe(0);
    expect(findPending(ws, 3, new Set([0]))).toBeNull();
    const a = fitLater(ws, 0, 3)!;
    expect(a.days[0]).toEqual([]);
    expect(a.days.flat().filter(k => k === 'B')).toHaveLength(1);
    expect(a.days[5].includes('B') || a.days[6].includes('B')).toBe(true);
    const b = doToday(ws, 0, 3);
    expect(b.days[3]).toEqual(['B', 'R1']);
    expect(b.days.flat().filter(k => k === 'A')).toHaveLength(1);
    expect(skip(ws, 0).resolved).toEqual([0]);
  });
});

describe('treino do dia', () => {
  it('monta A + corrida', () => {
    const e = buildEntries(['A', 'R1'], 'plano', 0);
    expect(e.map(x => x.kind)).toEqual(['warm', 'block', 'block', 'block', 'block', 'cardio']);
  });
  it('troca automática por falta de aparelho', () => {
    const r = resolveEx('hack', DEFAULT_EQUIP);
    expect(r.swapped).toBe(true);
    expect(r.n).toBe('Agachamento goblet');
    const e = buildEntries(['B'], 'plano', 0);
    const v = blockOf(e[1] as never, 0, DEFAULT_EQUIP);
    expect(v.exs[0].original).toBe('Agachamento hack');
  });
  it('academia grande: nada é trocado; no prédio, conta as trocas da semana', () => {
    const all = Object.fromEntries(EQUIP.map(([k]) => [k, true]));
    expect(weekSwaps(all, 0)).toBe(0);
    expect(weekSwaps(DEFAULT_EQUIP, 0)).toBeGreaterThan(0);
  });
  it('carga salva só vale a partir da semana marcada', () => {
    const rec = { name: 'Crucifixo reto', kg: 6, fromWeek: 1, prevKg: 5, updatedAt: 0 };
    expect(currentLoad(EX.cruc, rec, 0)).toBe(5);
    expect(currentLoad(EX.cruc, rec, 1)).toBe(6);
  });
});
