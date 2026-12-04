import Dexie, { type EntityTable } from 'dexie';
import type { LoadRec, Workout, Equip } from './domain/workout';
import type { WeekState } from './domain/schedule';
import { DEFAULT_EQUIP } from './domain/plan';

export interface Kv { key: string; value: unknown; updatedAt: number }
export interface WeekRec extends WeekState { monday: string; updatedAt: number }
export interface WeightRec { date: string; kg: number; updatedAt: number }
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
};
db.version(1).stores({ kv: 'key', workouts: 'date', loads: 'name', weeks: 'monday', weights: 'date' });
db.version(2).stores({ tombs: 'id' });

/** Tabelas que vão para o backup e o nome da chave de cada uma. */
export const SYNCED = { kv: 'key', workouts: 'date', loads: 'name', weeks: 'monday', weights: 'date' } as const;
export type SyncedTable = keyof typeof SYNCED;

/** Apaga um registro deixando a marca para o backup. */
export async function del(tbl: SyncedTable, key: string) {
  await db.transaction('rw', [db.table(tbl), db.tombs], async () => {
    await db.table(tbl).delete(key);
    await db.tombs.put({ id: tbl + '|' + key, tbl, key, updatedAt: Date.now() });
  });
}

/** z1/z3: velocidades da esteira (km/h), calibradas pela fala durante a corrida. */
export interface Settings { planStart: string; equip: Equip; weighDay: number; sound: boolean; z1: number; z3: number; machine: 'esteira' | 'bike' }
export const DEFAULT_SETTINGS: Settings = { planStart: '2026-11-30', equip: DEFAULT_EQUIP, weighDay: 3, sound: true, z1: 5, z3: 7.5, machine: 'esteira' };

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
  // restaurar conta como alteração nova: vai para o backup também
  const now = Date.now();
  const touch = <T extends { updatedAt: number }>(rows: T[] | undefined) => (rows || []).map(r => ({ ...r, updatedAt: Math.max(r.updatedAt || 0, now) }));
  await db.transaction('rw', [db.kv, db.workouts, db.loads, db.weeks, db.weights], async () => {
    await db.kv.bulkPut(touch(d.kv));
    await db.workouts.bulkPut(touch(d.workouts));
    await db.loads.bulkPut(touch(d.loads));
    await db.weeks.bulkPut(touch(d.weeks));
    await db.weights.bulkPut(touch(d.weights));
  });
}
