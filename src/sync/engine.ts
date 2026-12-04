import { db, SYNCED, type SyncedTable } from '../db';

/** Linha como fica na nuvem. */
export interface RemoteRow { tbl: string; key: string; data: unknown; deleted: boolean; updated_at: number; server_at?: string }

/** O que o motor precisa da nuvem (o Supabase implementa; os testes usam uma versão em memória). */
export interface Remote {
  push(rows: RemoteRow[]): Promise<void>;
  /** Linhas que chegaram depois de `since` (ISO), em ordem de chegada, em páginas. */
  pull(since: string | null, limit: number): Promise<RemoteRow[]>;
}

export interface SyncMeta { lastPush: number; lastPull: string | null }
const META_KEY = 'sync-meta';
export const readMeta = (): SyncMeta => { try { return { lastPush: 0, lastPull: null, ...JSON.parse(localStorage.getItem(META_KEY) || '{}') }; } catch { return { lastPush: 0, lastPull: null }; } };
export const writeMeta = (m: SyncMeta) => localStorage.setItem(META_KEY, JSON.stringify(m));
export const resetMeta = () => localStorage.removeItem(META_KEY);

const TABLES = Object.keys(SYNCED) as SyncedTable[];
const keyOf = (tbl: SyncedTable, row: Record<string, unknown>) => String(row[SYNCED[tbl]]);

/** Envia o que mudou desde o último envio. Retorna quantas linhas subiram. */
export async function pushChanges(remote: Remote, meta: SyncMeta): Promise<number> {
  const startedAt = Date.now();
  const byId = new Map<string, RemoteRow>();
  const add = (r: RemoteRow) => { const id = r.tbl + '|' + r.key; const cur = byId.get(id); if (!cur || r.updated_at >= cur.updated_at) byId.set(id, r); };
  for (const tbl of TABLES) {
    const rows = await db.table(tbl).filter((r: { updatedAt?: number }) => (r.updatedAt || 0) > meta.lastPush).toArray();
    rows.forEach((r: Record<string, unknown> & { updatedAt: number }) => add({ tbl, key: keyOf(tbl, r), data: r, deleted: false, updated_at: r.updatedAt }));
  }
  const tombs = await db.tombs.filter(t => t.updatedAt > meta.lastPush).toArray();
  for (const t of tombs) {
    const alive = await db.table(t.tbl).get(t.key);
    if (alive && (alive.updatedAt || 0) >= t.updatedAt) continue; // foi recriado depois: vale o registro
    add({ tbl: t.tbl, key: t.key, data: null, deleted: true, updated_at: t.updatedAt });
  }
  const rows = [...byId.values()];
  for (let i = 0; i < rows.length; i += 200) await remote.push(rows.slice(i, i + 200));
  meta.lastPush = startedAt - 1;
  return rows.length;
}

/** Baixa o que chegou na nuvem e aplica onde a versão da nuvem for mais nova. Retorna quantas mudaram aqui. */
export async function pullChanges(remote: Remote, meta: SyncMeta): Promise<number> {
  let applied = 0;
  for (;;) {
    const page = await remote.pull(meta.lastPull, 500);
    if (!page.length) break;
    for (const r of page) {
      if (!(r.tbl in SYNCED)) continue;
      const tbl = r.tbl as SyncedTable;
      const local = await db.table(tbl).get(r.key);
      const tomb = await db.tombs.get(tbl + '|' + r.key);
      const localAt = Math.max(local?.updatedAt ?? -1, tomb?.updatedAt ?? -1);
      if (r.updated_at <= localAt) continue;
      await db.transaction('rw', [db.table(tbl), db.tombs], async () => {
        if (r.deleted) {
          await db.table(tbl).delete(r.key);
          await db.tombs.put({ id: tbl + '|' + r.key, tbl, key: r.key, updatedAt: r.updated_at });
        } else {
          await db.table(tbl).put(r.data);
          if (tomb) await db.tombs.delete(tomb.id);
        }
      });
      applied++;
    }
    meta.lastPull = page[page.length - 1].server_at || meta.lastPull;
    if (page.length < 500) break;
  }
  return applied;
}

/** Um ciclo completo: primeiro baixa (para não sobrescrever algo mais novo), depois envia. */
export async function syncOnce(remote: Remote) {
  const meta = readMeta();
  const pulled = await pullChanges(remote, meta);
  writeMeta(meta);
  const pushed = await pushChanges(remote, meta);
  writeMeta(meta);
  return { pulled, pushed };
}
