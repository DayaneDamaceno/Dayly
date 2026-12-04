import { EX, LIB, REPS, session, type BlockType, type EquipKey, type ExDef, type SessionKey } from './plan';
import type { Feel } from './progression';

export type Mode = 'plano' | 'leve' | 'livre' | 'meu';

export type Entry =
  | { id: string; kind: 'warm'; s: SessionKey; bi: number; warm: 'A' | 'L'; done: boolean }
  | { id: string; kind: 'block'; s?: SessionKey; bi?: number; lib?: number; extra?: boolean; done: boolean[]; feel: Record<number, Feel>; over: Record<number, number>; reps?: number | string; rest?: number }
  | { id: string; kind: 'cardio'; ck: 'run' | 'hiit' | 'free'; key?: SessionKey; label?: string; dur?: number; machine?: 'esteira' | 'bike'; done: boolean; sec?: number; leve?: boolean };

export type BlockEntry = Extract<Entry, { kind: 'block' }>;

export interface Workout {
  date: string;          // chave
  week: number;
  sessions: SessionKey[];
  mode: Mode;
  /** nome do treino quando é um dos seus (mode = 'meu') */
  title?: string;
  entries: Entry[];
  finished: boolean;
  updatedAt: number;
}

export type Equip = Partial<Record<EquipKey, boolean>>;
export const haveEq = (req: EquipKey[], eq: Equip) => req.every(r => !!eq[r]);

const LEVE = ['Gato-camelo', 'Alongamento de quadril (90/90)', 'Respiração com joelhos no peito'];

export function libEntry(li: number, extra: boolean, id: string): BlockEntry {
  return { id, kind: 'block', lib: li, extra, done: [false, false, false], feel: {}, over: {} };
}

export function buildEntries(sessions: SessionKey[], mode: Mode, w: number): Entry[] {
  if (mode === 'livre' || mode === 'meu') return [];
  if (mode === 'leve') {
    return [
      { id: 'leve-c', kind: 'cardio', ck: 'free', machine: 'esteira', dur: 20, label: 'Caminhada leve', leve: true, done: false },
      ...LEVE.map((n, i) => libEntry(LIB.findIndex(x => x.n === n), false, 'leve-' + i))
    ];
  }
  const out: Entry[] = [];
  sessions.filter(k => k === 'A' || k === 'B' || k === 'D').forEach(k => {
    session(k as 'A' | 'B' | 'D', w).forEach((b, bi) => {
      if (b.t === 'warm') out.push({ id: k + bi, kind: 'warm', s: k, bi, warm: b.warm!, done: false });
      else out.push({ id: k + bi, kind: 'block', s: k, bi, done: [false, false, false], feel: {}, over: {} });
    });
  });
  sessions.filter(k => !(k === 'A' || k === 'B' || k === 'D')).forEach(k => {
    out.push(k === 'C' ? { id: 'C', kind: 'cardio', ck: 'hiit', key: 'C', done: false } : { id: k, kind: 'cardio', ck: 'run', key: k, done: false });
  });
  return out;
}

export interface ResolvedEx extends ExDef {
  swapped: boolean;
  manual?: boolean;
  original?: string;
  missing?: EquipKey[];
}

export function resolveEx(key: string, eq: Equip): ResolvedEx {
  const d = EX[key];
  if (haveEq(d.req, eq)) return { ...d, swapped: false };
  const subs = d.subs || [];
  const sub = subs.find(x => haveEq(x.req, eq)) || subs[subs.length - 1];
  if (!sub) return { ...d, swapped: false };
  return { ...sub, g: d.g, swapped: true, original: d.n, missing: d.req.filter(r => !eq[r]) };
}

export interface BlockView { type: BlockType; rest: number; reps: number | string; exs: ResolvedEx[] }

export function blockOf(e: BlockEntry, w: number, eq: Equip): BlockView {
  if (e.lib !== undefined) {
    const x = LIB[e.lib];
    return { type: 'meta', rest: e.rest ?? x.rest, reps: e.reps ?? x.reps, exs: [applyOver(e, 0, { ...x, swapped: false })] };
  }
  const b = session(e.s as 'A' | 'B' | 'D', w)[e.bi!];
  return { type: b.t, rest: b.rest, reps: REPS[w], exs: b.ex.map((k, i) => applyOver(e, i, resolveEx(k, eq))) };
}

function applyOver(e: BlockEntry, i: number, ex: ResolvedEx): ResolvedEx {
  const li = e.over[i];
  if (li === undefined || li === null) return ex;
  const x = LIB[li];
  return { ...x, g: ex.g, swapped: true, manual: true, original: ex.original || ex.n };
}

/** Carga atual de um exercício: registro salvo (se já vale nesta semana) ou carga inicial. */
export interface LoadRec { name: string; kg: number; fromWeek: number; prevKg: number | null; updatedAt: number }
export function currentLoad(ex: ExDef, rec: LoadRec | undefined, w: number): number {
  if (!rec) return ex.kg;
  if (rec.fromWeek <= w) return rec.kg;
  return rec.prevKg ?? ex.kg;
}

export const entryDone = (e: Entry) => (e.kind === 'block' ? e.done.every(Boolean) : e.done);
export const entryProgress = (e: Entry) => (e.kind === 'block' ? e.done.some(Boolean) : e.done);
export const hasProgress = (w: Workout | undefined) => !!w && w.entries.some(entryProgress);

/** Quantos exercícios diferentes da semana (A, B e D) o app troca por falta de aparelho. */
export function weekSwaps(eq: Equip, w: number): number {
  const keys = new Set((['A', 'B', 'D'] as const).flatMap(k => session(k, w).filter(b => b.t !== 'warm').flatMap(b => b.ex)));
  return [...keys].filter(k => resolveEx(k, eq).swapped).length;
}
