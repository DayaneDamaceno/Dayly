import { describe, expect, it } from 'vitest';
import { announce, askCalibration, calibrate, cardioBlocks, cardioPushes, durWords, elapsedOf, kcalUntil, position, totalSec } from './cardio';

describe('cardio guiado', () => {
  it('corrida 1 da semana 1: 5 min + 7×(30 s + 90 s) + 5 min = 24 min', () => {
    const b = cardioBlocks({ ck: 'run', key: 'R1' }, 'esteira', 0, 5, 7.5);
    expect(b).toHaveLength(16);
    expect(totalSec(b)).toBe(24 * 60);
    expect(b[1].target).toContain('7,5 km/h');
  });
  it('prova de 3 km usa a velocidade calibrada', () => {
    const b = cardioBlocks({ ck: 'run', key: 'R3' }, 'esteira', 11, 5, 8);
    expect(b[1].sec).toBe(Math.round((3 / 8) * 3600));
  });
  it('abdominal: 2 rodadas nas 6 primeiras semanas, 3 depois', () => {
    expect(totalSec(cardioBlocks({ ck: 'hiit', key: 'C' }, 'esteira', 0, 5, 7.5))).toBe(8 * 60);
    expect(totalSec(cardioBlocks({ ck: 'hiit', key: 'C' }, 'esteira', 6, 5, 7.5))).toBe(12 * 60);
  });
  it('livre de 20 min fecha 20 min', () => {
    expect(totalSec(cardioBlocks({ ck: 'free', dur: 20 }, 'bike', 0, 5, 7.5))).toBe(20 * 60);
  });
  it('posição e gasto', () => {
    const b = cardioBlocks({ ck: 'run', key: 'R1' }, 'esteira', 0, 5, 7.5);
    expect(position(b, 0)).toMatchObject({ idx: 0, left: 300 });
    expect(position(b, 310)).toMatchObject({ idx: 1, left: 20 });
    expect(kcalUntil(b, 0, 65)).toBe(0);
    expect(kcalUntil(b, totalSec(b), 65)).toBeGreaterThan(100);
  });
});

describe('cardio: relógio e calibração', () => {
  const r = { date: '2026-12-04', sel: { ck: 'run' as const, key: 'R1' as const }, machine: 'esteira' as const, entryId: 'R1', base: 30, startedAt: 1_000_000, calAt: -1 };
  it('tempo pelo relógio, limitado ao total', () => {
    expect(elapsedOf(r, 1_010_000, 1440)).toBe(40);
    expect(elapsedOf({ ...r, startedAt: null }, 9e9, 1440)).toBe(30);
    expect(elapsedOf(r, 9e9, 1440)).toBe(1440);
  });
  it('pergunta só depois de um tiro, uma vez', () => {
    const b = cardioBlocks(r.sel, 'esteira', 0, 5, 7.5);
    expect(askCalibration(r, b, 1)).toBe(false);
    expect(askCalibration(r, b, 2)).toBe(true);
    expect(askCalibration({ ...r, calAt: 2 }, b, 2)).toBe(false);
    expect(askCalibration({ ...r, machine: 'bike' }, b, 2)).toBe(false);
    expect(askCalibration(r, b, b.length - 1)).toBe(false);
  });
  it('ajusta 0,3 km/h dentro de 6–10', () => {
    expect(calibrate(7.5, 'facil')).toBe(7.8);
    expect(calibrate(7.5, 'pesado')).toBe(7.2);
    expect(calibrate(9.9, 'facil')).toBe(10);
  });
});

describe('avisos do cardio', () => {
  it('caminhada do treino leve não tem corrida', () => {
    const b = cardioBlocks({ ck: 'free', dur: 20, leve: true }, 'esteira', 0, 5, 7.5);
    expect(b.some(x => x.zone === 3)).toBe(false);
    expect(totalSec(b)).toBe(20 * 60);
    expect(b.map(x => x.title)).toContain('Caminhada mais rápida');
  });
  it('a voz fala o bloco, a velocidade e o tempo', () => {
    const b = cardioBlocks({ ck: 'run', key: 'R1' }, 'esteira', 0, 5, 7.5);
    expect(announce(b[1])).toBe('Agora: Corrida. 7,5 quilômetros por hora. fala com dificuldade. 30 segundos.');
    expect(durWords(90)).toBe('1 minuto e meio');
    expect(durWords(300)).toBe('5 minutos');
  });
  it('agenda uma notificação por troca, a partir de agora', () => {
    const b = cardioBlocks({ ck: 'free', dur: 20, leve: true }, 'esteira', 0, 5, 7.5);
    const p = cardioPushes(b, 0, 1_000_000);
    expect(p).toHaveLength(b.length); // trocas (sem o 1º bloco) + fim
    expect(p[0]).toMatchObject({ at: 1_000_000 + b[0].sec * 1000, tag: 'cardio-1' });
    expect(p[p.length - 1].tag).toBe('cardio-fim');
    // já no meio: só o que falta
    expect(cardioPushes(b, b[0].sec + 10, 0)).toHaveLength(b.length - 1);
  });
});
