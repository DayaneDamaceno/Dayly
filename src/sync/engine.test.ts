import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';

// localStorage mínimo para o Node
const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: k => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, String(v)), removeItem: k => void mem.delete(k),
  clear: () => mem.clear(), key: () => null, length: 0
};

const { db, del } = await import('../db');
const { syncOnce, resetMeta } = await import('./engine');
import type { Remote, RemoteRow } from './engine';

/** Nuvem em memória com as mesmas regras do schema.sql. */
function fakeCloud() {
  const rows = new Map<string, RemoteRow>();
  let clock = 0;
  const remote: Remote = {
    async push(batch) {
      const ids = batch.map(r => r.tbl + '|' + r.key);
      if (new Set(ids).size !== ids.length) throw new Error('mesma chave duas vezes no envio');
      for (const r of batch) {
        const id = r.tbl + '|' + r.key, old = rows.get(id);
        if (old && r.updated_at < old.updated_at) continue;
        rows.set(id, { ...r, data: r.data == null ? null : JSON.parse(JSON.stringify(r.data)), server_at: new Date(1e12 + ++clock).toISOString() });
      }
    },
    async pull(since, limit) {
      return [...rows.values()].filter(r => !since || r.server_at! > since).sort((a, b) => a.server_at!.localeCompare(b.server_at!)).slice(0, limit);
    }
  };
  return { rows, remote };
}

async function wipeLocal() {
  await Promise.all([db.kv.clear(), db.workouts.clear(), db.loads.clear(), db.weeks.clear(), db.weights.clear(), db.tombs.clear()]);
  resetMeta();
}

describe('backup', () => {
  beforeEach(wipeLocal);

  it('envia, e um celular novo recebe tudo', async () => {
    const cloud = fakeCloud();
    await db.weights.put({ date: '2026-12-03', kg: 64.6, updatedAt: Date.now() });
    await db.loads.put({ name: 'Crucifixo reto', kg: 6, fromWeek: 1, prevKg: 5, updatedAt: Date.now() });
    const r1 = await syncOnce(cloud.remote);
    expect(r1.pushed).toBe(2);
    expect(cloud.rows.size).toBe(2);

    await wipeLocal(); // "celular novo"
    const r2 = await syncOnce(cloud.remote);
    expect(r2.pulled).toBe(2);
    expect((await db.weights.get('2026-12-03'))?.kg).toBe(64.6);
    expect((await db.loads.get('Crucifixo reto'))?.kg).toBe(6);
  });

  it('só envia o que mudou', async () => {
    const cloud = fakeCloud();
    await db.weights.put({ date: '2026-12-03', kg: 64.6, updatedAt: Date.now() });
    await new Promise(r => setTimeout(r, 5));
    await syncOnce(cloud.remote);
    await new Promise(r => setTimeout(r, 5));
    await db.weights.put({ date: '2026-12-10', kg: 64.2, updatedAt: Date.now() });
    const r = await syncOnce(cloud.remote);
    expect(r.pushed).toBe(1);
  });

  it('apagar no app apaga no backup', async () => {
    const cloud = fakeCloud();
    await db.weights.put({ date: '2026-12-03', kg: 64.6, updatedAt: Date.now() });
    await syncOnce(cloud.remote);
    await new Promise(r => setTimeout(r, 5));
    await del('weights', '2026-12-03');
    await syncOnce(cloud.remote);
    expect(cloud.rows.get('weights|2026-12-03')?.deleted).toBe(true);
    await wipeLocal();
    await syncOnce(cloud.remote);
    expect(await db.weights.get('2026-12-03')).toBeUndefined();
  });

  it('apagar e recriar (desfazer) não manda as duas coisas', async () => {
    const cloud = fakeCloud();
    await del('weeks', '2026-11-30');
    await new Promise(r => setTimeout(r, 5));
    await db.weeks.put({ monday: '2026-11-30', days: [], resolved: [], updatedAt: Date.now() });
    await syncOnce(cloud.remote);
    expect(cloud.rows.get('weeks|2026-11-30')?.deleted).toBe(false);
  });

  it('versão mais nova da nuvem ganha; mais velha não sobrescreve', async () => {
    const cloud = fakeCloud();
    await cloud.remote.push([{ tbl: 'weights', key: '2026-12-03', data: { date: '2026-12-03', kg: 63.9, updatedAt: 2000 }, deleted: false, updated_at: 2000 }]);
    await db.weights.put({ date: '2026-12-03', kg: 64.6, updatedAt: 1000 });
    await syncOnce(cloud.remote);
    expect((await db.weights.get('2026-12-03'))?.kg).toBe(63.9);
    expect((cloud.rows.get('weights|2026-12-03')?.data as { kg: number }).kg).toBe(63.9);
  });
});
