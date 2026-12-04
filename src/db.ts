import Dexie, { type EntityTable } from 'dexie';
import type { LoadRec, Workout, Equip } from './domain/workout';
import type { Routine } from './domain/routines';
import type { WeekState } from './domain/schedule';
import { DEFAULT_EQUIP } from './domain/plan';
import type { Food, FoodItem, MealId } from './domain/food';
import { DEFAULT_REMIND, type RemindPrefs } from './domain/reminders';

export interface Kv { key: string; value: unknown; updatedAt: number }
export interface WeekRec extends WeekState { monday: string; updatedAt: number }
export interface WeightRec { date: string; kg: number; updatedAt: number }
export interface DayFood { date: string; meals: Partial<Record<MealId, { items: FoodItem[]; done: boolean }>>; updatedAt: number }
export interface DayWater { date: string; log: { t: string; ml: number }[]; updatedAt: number }
export interface Fav { id: string; name: string; items: FoodItem[]; updatedAt: number }
export type MyFood = Food & { updatedAt: number };
export interface PeriodRec { start: string; days: number | null; updatedAt: number }
/** Medidas com fita ou bioimpedância de um dia. id = tipo|data */
export interface Measure { id: string; kind: 'fita' | 'bio'; date: string; v: Record<string, number>; updatedAt: number }
export interface Symptoms { date: string; list: string[]; updatedAt: number }
/** Marca de registro apagado, para o backup também apagar. */
export interface Tomb { id: string; tbl: string; key: string; updatedAt: number }

// Todos os registros têm updatedAt: na fase do backup (Supabase), sobe o que mudou depois do último envio.
export const db = new Dexie('dayly') as Dexie & {
  kv: EntityTable<Kv, 'key'>;
  workouts: EntityTable<Workout, 'date'>;
  loads: EntityTable<LoadRec, 'name'>;
  weeks: EntityTable<WeekRec, 'monday'>;
  weights: EntityTable<WeightRec, 'date'>;
  tombs: EntityTable<Tomb, 'id'>;
  food: EntityTable<DayFood, 'date'>;
  water: EntityTable<DayWater, 'date'>;
  favs: EntityTable<Fav, 'id'>;
  foods: EntityTable<MyFood, 'id'>;
  periods: EntityTable<PeriodRec, 'start'>;
  measures: EntityTable<Measure, 'id'>;
  symptoms: EntityTable<Symptoms, 'date'>;
  routines: EntityTable<Routine, 'id'>;
};
db.version(1).stores({ kv: 'key', workouts: 'date', loads: 'name', weeks: 'monday', weights: 'date' });
db.version(2).stores({ tombs: 'id' });
db.version(3).stores({ food: 'date', water: 'date', favs: 'id', foods: 'id' });
db.version(4).stores({ periods: 'start', measures: 'id', symptoms: 'date' });
db.version(5).stores({ routines: 'id' });

/** Tabelas que vão para o backup e o nome da chave de cada uma. */
export const SYNCED = { kv: 'key', workouts: 'date', loads: 'name', weeks: 'monday', weights: 'date', food: 'date', water: 'date', favs: 'id', foods: 'id', periods: 'start', measures: 'id', symptoms: 'date', routines: 'id' } as const;
export type SyncedTable = keyof typeof SYNCED;

/** Apaga um registro deixando a marca para o backup. */
export async function del(tbl: SyncedTable, key: string) {
  await db.transaction('rw', [db.table(tbl), db.tombs], async () => {
    await db.table(tbl).delete(key);
    await db.tombs.put({ id: tbl + '|' + key, tbl, key, updatedAt: Date.now() });
  });
}

/** z1/z3: velocidades da esteira (km/h), calibradas pela fala durante a corrida. */
export interface Settings { planStart: string; equip: Equip; weighDay: number; sound: boolean; z1: number; z3: number; machine: 'esteira' | 'bike'; kcalGoal: number; remind: RemindPrefs; gym: 'predio' | 'grande'; heightCm: number; birthYear: number; kcalAuto: boolean }
export const DEFAULT_SETTINGS: Settings = { planStart: '2026-11-30', equip: DEFAULT_EQUIP, weighDay: 3, sound: true, z1: 5, z3: 7.5, machine: 'esteira', kcalGoal: 1500, remind: DEFAULT_REMIND, gym: 'predio', heightCm: 0, birthYear: 0, kcalAuto: true };

export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  await db.kv.put({ key, value, updatedAt: Date.now() });
}
export function readSettings(rows: Kv[] | undefined): Settings {
  const s: Settings = { ...DEFAULT_SETTINGS };
  (rows || []).forEach(r => { if (r.key in s) (s as unknown as Record<string, unknown>)[r.key] = r.value; });
  return s;
}

const TABLES = Object.keys(SYNCED) as SyncedTable[];

export async function exportAll() {
  const out: Record<string, unknown> = { app: 'dayly', version: 2, exportedAt: new Date().toISOString() };
  for (const t of TABLES) out[t] = await db.table(t).toArray();
  return out;
}

export async function importAll(data: unknown) {
  const d = data as Record<string, unknown>;
  if (!d || d.app !== 'dayly') throw new Error('Arquivo não é um backup do app.');
  // restaurar conta como alteração nova: vai para o backup também
  const now = Date.now();
  await db.transaction('rw', TABLES.map(t => db.table(t)), async () => {
    for (const t of TABLES) {
      const rows = d[t] as { updatedAt?: number }[] | undefined;
      if (rows && rows.length) await db.table(t).bulkPut(rows.map(r => ({ ...r, updatedAt: Math.max(r.updatedAt || 0, now) })));
    }
  });
}
