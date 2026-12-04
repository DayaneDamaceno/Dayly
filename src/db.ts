import Dexie, { type EntityTable } from 'dexie';
import type { LoadRec, Workout, Equip } from './domain/workout';
import type { WeekState } from './domain/schedule';
import { DEFAULT_EQUIP } from './domain/plan';

export interface Kv { key: string; value: unknown; updatedAt: number }
export interface WeekRec extends WeekState { monday: string; updatedAt: number }
export interface WeightRec { date: string; kg: number; updatedAt: number }

// Todos os registros têm updatedAt: na fase do backup (Supabase), sobe o que mudou depois do último envio.
export const db = new Dexie('dayly') as Dexie & {
  kv: EntityTable<Kv, 'key'>;
  workouts: EntityTable<Workout, 'date'>;
  loads: EntityTable<LoadRec, 'name'>;
  weeks: EntityTable<WeekRec, 'monday'>;
  weights: EntityTable<WeightRec, 'date'>;
};
db.version(1).stores({ kv: 'key', workouts: 'date', loads: 'name', weeks: 'monday', weights: 'date' });

export interface Settings { planStart: string; equip: Equip; weighDay: number; sound: boolean }
export const DEFAULT_SETTINGS: Settings = { planStart: '2026-11-30', equip: DEFAULT_EQUIP, weighDay: 3, sound: true };

export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  await db.kv.put({ key, value, updatedAt: Date.now() });
}
export function readSettings(rows: Kv[] | undefined): Settings {
  const s: Settings = { ...DEFAULT_SETTINGS };
  (rows || []).forEach(r => { if (r.key in s) (s as unknown as Record<string, unknown>)[r.key] = r.value; });
  return s;
}

export async function exportAll() {
  const [kv, workouts, loads, weeks, weights] = await Promise.all([db.kv.toArray(), db.workouts.toArray(), db.loads.toArray(), db.weeks.toArray(), db.weights.toArray()]);
  return { app: 'dayly', version: 1, exportedAt: new Date().toISOString(), kv, workouts, loads, weeks, weights };
}

export async function importAll(data: unknown) {
  const d = data as Awaited<ReturnType<typeof exportAll>>;
  if (!d || d.app !== 'dayly') throw new Error('Arquivo não é um backup do app.');
  await db.transaction('rw', [db.kv, db.workouts, db.loads, db.weeks, db.weights], async () => {
    await db.kv.bulkPut(d.kv || []);
    await db.workouts.bulkPut(d.workouts || []);
    await db.loads.bulkPut(d.loads || []);
    await db.weeks.bulkPut(d.weeks || []);
    await db.weights.bulkPut(d.weights || []);
  });
}
