// Gasto estimado do treino (kcal): MET × peso × horas, pelo tempo de cada parte.
// Musculação: ~45 s por exercício em cada série (MET 5) + o descanso (MET 2,5).
import { LIB, session, type SessionKey } from './plan';
import { cardioBlocks, kcalUntil, totalSec, type CardioSel, type Machine } from './cardio';
import { buildEntries, type Entry, type Mode } from './workout';

export interface BurnCtx { w: number; kg: number; z1: number; z3: number; machine: Machine }
export interface Burn { plan: number; done: number }

const SET_WORK = 45;
const kcal = (met: number, kg: number, sec: number) => (met * kg * sec) / 3600;
const WARM_MIN = { A: 5, L: 8 };

function cardioSel(e: Extract<Entry, { kind: 'cardio' }>): CardioSel {
  return e.ck === 'run' ? { ck: 'run', key: e.key as CardioSel['key'] } : e.ck === 'hiit' ? { ck: 'hiit', key: 'C' } : { ck: 'free', dur: e.dur || 20, leve: e.leve };
}

/** Gasto previsto de uma parte do treino e quanto já foi feito. */
export function entryBurn(e: Entry, c: BurnCtx): Burn {
  if (e.kind === 'warm') {
    const p = kcal(3.5, c.kg, WARM_MIN[e.warm] * 60);
    return { plan: p, done: e.done ? p : 0 };
  }
  if (e.kind === 'cardio') {
    const blocks = cardioBlocks(cardioSel(e), e.machine || c.machine, c.w, c.z1, c.z3);
    const total = totalSec(blocks);
    const p = kcalUntil(blocks, total, c.kg);
    return { plan: p, done: e.done ? (e.sec ? kcalUntil(blocks, Math.min(e.sec, total), c.kg) : p) : 0 };
  }
  let nEx = 1, rest = 60, met = 5;
  if (e.lib !== undefined) {
    const l = LIB[e.lib];
    if (l?.cardio) { const p = kcal(5, c.kg, 600); return { plan: p, done: e.done.some(Boolean) ? p : 0 }; }
    rest = e.rest ?? l?.rest ?? 60;
    if (l?.g === 'Mobilidade') met = 2.5;
  } else if (e.s && e.bi !== undefined && (e.s === 'A' || e.s === 'B' || e.s === 'D')) {
    const b = session(e.s, c.w)[e.bi];
    if (b) { nEx = b.ex.length; rest = b.rest; }
  }
  const perSet = kcal(met, c.kg, SET_WORK * nEx) + kcal(2.5, c.kg, rest);
  return { plan: perSet * e.done.length, done: perSet * e.done.filter(Boolean).length };
}

const round5 = (v: number) => Math.round(v / 5) * 5;

/** Soma de um treino: previsto (arredondado de 5 em 5) e feito. */
export function workoutBurn(entries: Entry[], c: BurnCtx): Burn {
  let plan = 0, done = 0;
  for (const e of entries) { const b = entryBurn(e, c); plan += b.plan; done += b.done; }
  return { plan: round5(plan), done: Math.round(done) };
}

/** Previsto para um dia do plano (sessões da semana). */
export const sessionsBurn = (sessions: SessionKey[], mode: Mode, c: BurnCtx) =>
  sessions.length || mode !== 'plano' ? workoutBurn(buildEntries(sessions, mode, c.w), c).plan : 0;

/** Saldo do dia: meta − comeu + treino. Positivo = sobrou (bom); negativo = passou. */
export function dayBalance(goal: number, eaten: number, burned: number) {
  const balance = goal - eaten + burned;
  const over = eaten - goal; // quanto passou só da meta
  const state: 'ok' | 'covered' | 'over' = over <= 0 ? 'ok' : balance >= 0 ? 'covered' : 'over';
  return { balance, over, state };
}
