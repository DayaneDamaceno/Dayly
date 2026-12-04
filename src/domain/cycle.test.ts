import { describe, expect, it } from 'vitest';
import { calendarMarks, pillText, predict, retentionDay, type Period } from './cycle';

const hist: Period[] = [
  { start: '2026-06-17', days: 5 }, { start: '2026-07-15', days: 4 }, { start: '2026-08-13', days: 5 },
  { start: '2026-09-09', days: 6 }, { start: '2026-10-09', days: 5 }, { start: '2026-11-08', days: 5 }
];

describe('ciclo', () => {
  it('sem registro: não inventa nada', () => {
    const p = predict([], '2026-12-04');
    expect(p.has).toBe(false);
    expect(pillText(p)).toBe('');
  });
  it('um registro: usa 28 dias até aprender', () => {
    const p = predict([{ start: '2026-11-20', days: 5 }], '2026-12-04');
    expect(p).toMatchObject({ learned: 0, len: 28, day: 15, next: '2026-12-18', daysTo: 14 });
  });
  it('aprende com o histórico (recentes pesam mais)', () => {
    const p = predict(hist, '2026-12-04');
    expect(p.lens).toEqual([28, 29, 27, 30, 30]);
    expect(p.len).toBe(29);            // ponderada: (28+58+81+120+150)/15 = 29,1
    expect(p.perLen).toBe(5);
    expect(p.next).toBe('2026-12-07');
    expect(p.daysTo).toBe(3);
    expect(pillText(p)).toBe('Menstruação em 3 dias');
    expect(p.phase).toBe('fase lútea');
  });
  it('em andamento e atrasada', () => {
    const on = predict([...hist, { start: '2026-12-03', days: null }], '2026-12-04');
    expect(on).toMatchObject({ inPeriod: true, ongoing: true, day: 2 });
    expect(pillText(on)).toBe('Dia 2 da menstruação');
    const late = predict(hist, '2026-12-10');
    expect(late.late).toBe(3);
    expect(pillText(late)).toBe('Atrasada 3 dias');
  });
  it('esqueceu de registrar meses: projeta em vez de dizer "atrasada 60 dias"', () => {
    const p = predict(hist, '2027-02-01');
    expect(p.late).toBe(0);
    expect(p.daysTo).toBeGreaterThanOrEqual(0);
  });
  it('ciclo absurdo (faltou um mês) não entra na média', () => {
    const p = predict([{ start: '2026-01-01', days: 5 }, { start: '2026-03-01', days: 5 }, { start: '2026-03-29', days: 5 }], '2026-04-10');
    expect(p.lens).toEqual([28]);
  });
  it('calendário e retenção', () => {
    const p = predict(hist, '2026-12-04');
    const m = calendarMarks(hist, p, '2026-12-04');
    expect(m['2026-11-08']).toBe('start');
    expect(m['2026-11-12']).toBe('per');
    expect(m['2026-12-07']).toBe('pred');
    expect(m['2026-11-23']).toBeUndefined(); // passado não ganha previsão
    expect(retentionDay(hist, '2026-11-05')).toBe(true);
    expect(retentionDay(hist, '2026-11-20')).toBe(false);
  });
});
