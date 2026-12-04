import { LIB, REPS, session } from './plan';
import { resolveEx, type Entry, type Equip } from './workout';

/** Um exercício de um treino seu. n = nome na biblioteca (o índice pode mudar; o nome não). Cardio: reps = minutos. */
export interface RoutineItem { n: string; sets: number; reps: number | string; rest: number }
/** Treino montado por você, fora do plano de 12 semanas. */
export interface Routine { id: string; name: string; items: RoutineItem[]; updatedAt: number }

export const libIndex = (n: string) => LIB.findIndex(x => x.n === n);
export const REST_OPTS = [30, 45, 60, 75, 90, 120, 180];

/** Item novo com o padrão da biblioteca: 3 séries, reps e descanso sugeridos. */
export function newItem(li: number): RoutineItem {
  const x = LIB[li];
  return x.cardio ? { n: x.n, sets: 1, reps: 10, rest: 0 } : { n: x.n, sets: 3, reps: x.reps, rest: x.rest };
}

/** Monta os itens do treino de hoje a partir de um treino seu. Exercício que sumiu da biblioteca é ignorado. */
export function routineEntries(r: Routine, stamp = Date.now()): Entry[] {
  const out: Entry[] = [];
  r.items.forEach((it, i) => {
    const li = libIndex(it.n);
    if (li < 0) return;
    const x = LIB[li], id = 'r' + stamp + '-' + i;
    if (x.cardio) out.push({ id, kind: 'cardio', ck: 'free', machine: x.cardio, dur: Math.max(1, parseInt(String(it.reps), 10) || 10), label: x.n, done: false });
    else out.push({ id, kind: 'block', lib: li, done: Array.from({ length: Math.min(6, Math.max(1, it.sets)) }, () => false), feel: {}, over: {}, reps: it.reps, rest: it.rest });
  });
  return out;
}

/** Copia um treino do plano (na semana w, já com as trocas pelos seus aparelhos) como ponto de partida. */
export function fromSession(key: 'A' | 'B' | 'D', w: number, eq: Equip): RoutineItem[] {
  return session(key, w).filter(b => b.t !== 'warm').flatMap(b => b.ex.map(k => ({ n: resolveEx(k, eq).n, sets: 3, reps: REPS[w], rest: b.rest })))
    .filter(it => libIndex(it.n) >= 0);
}

export const routineSummary = (r: Routine) => {
  const n = r.items.length, sets = r.items.reduce((a, b) => a + (LIB[libIndex(b.n)]?.cardio ? 0 : b.sets), 0);
  return n + (n === 1 ? ' exercício' : ' exercícios') + (sets ? ' · ' + sets + ' séries' : '');
};
