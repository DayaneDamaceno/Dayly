import { DEFAULT_WEEK, isStrength, type SessionKey } from './plan';
import { diffDays, mondayOf, type Iso } from './dates';

/** Índice da semana do plano (0–11) para uma data; null se antes do início. Depois da 12ª, fica na 12ª. */
export function weekIndex(planStart: Iso, date: Iso): number | null {
  const d = diffDays(mondayOf(planStart), mondayOf(date));
  if (d < 0) return null;
  return Math.min(11, Math.floor(d / 7));
}
export function planFinished(planStart: Iso, date: Iso) {
  return diffDays(mondayOf(planStart), mondayOf(date)) >= 12 * 7;
}

export interface WeekState {
  days: SessionKey[][];   // plano (possivelmente reorganizado) seg..dom
  resolved: number[];     // dias pendentes já resolvidos (pulados)
}
export const defaultWeek = (): WeekState => ({ days: DEFAULT_WEEK.map(d => d.slice()), resolved: [] });

/** Dia de treino anterior a hoje, não feito e não resolvido. */
export function findPending(ws: WeekState, today: number, doneDays: Set<number>): number | null {
  for (let i = 0; i < today; i++) {
    if (ws.days[i].length && !doneDays.has(i) && !ws.resolved.includes(i)) return i;
  }
  return null;
}

/** Melhor dia futuro (depois de hoje) para encaixar um treino: um dia que já é de treino, com menos musculação. */
export function fitDay(ws: WeekState, today: number): number | null {
  let best: number | null = null, bestScore = Infinity;
  for (let i = today + 1; i < 7; i++) {
    if (!ws.days[i].length) continue;
    const score = ws.days[i].filter(isStrength).length * 10 + ws.days[i].length;
    if (score < bestScore) { best = i; bestScore = score; }
  }
  return best;
}

const clone = (ws: WeekState): WeekState => ({ days: ws.days.map(d => d.slice()), resolved: ws.resolved.slice() });

/** Leva o abdominal (C) para outro dia se o destino ficar cheio. */
function relieve(ws: WeekState, day: number) {
  if (ws.days[day].filter(isStrength).length > 0 && ws.days[day].includes('C')) {
    const other = [6, 5, 4].find(i => i !== day && ws.days[i].length && !ws.days[i].includes('C'));
    if (other !== undefined) { ws.days[day] = ws.days[day].filter(k => k !== 'C'); ws.days[other].push('C'); }
  }
}

export function fitLater(ws0: WeekState, pending: number, today: number): WeekState | null {
  const target = fitDay(ws0, today);
  if (target === null) return null;
  const ws = clone(ws0);
  ws.days[target] = ws.days[target].concat(ws.days[pending]);
  ws.days[pending] = [];
  relieve(ws, target);
  return ws;
}

export function doToday(ws0: WeekState, pending: number, today: number): WeekState {
  const ws = clone(ws0);
  const moved = ws.days[pending];
  const todayStrength = ws.days[today].filter(isStrength);
  ws.days[today] = moved.concat(ws.days[today].filter(k => !isStrength(k)));
  ws.days[pending] = [];
  if (todayStrength.length) {
    const target = fitDay(ws, today);
    if (target !== null) { ws.days[target] = ws.days[target].concat(todayStrength); relieve(ws, target); }
  }
  return ws;
}

export function skip(ws0: WeekState, pending: number): WeekState {
  const ws = clone(ws0);
  ws.resolved.push(pending);
  return ws;
}
