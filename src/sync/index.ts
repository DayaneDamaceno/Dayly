import Dexie from 'dexie';
import { useSyncExternalStore } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, supabaseRemote } from './supabase';
import { readMeta, resetMeta, syncOnce } from './engine';
import { logError } from '../device';

export interface SyncState {
  session: Session | null;
  email: string | null;
  status: 'off' | 'idle' | 'syncing' | 'error' | 'offline';
  lastOk: number | null;
  error: string | null;
}

let state: SyncState = { session: null, email: null, status: 'off', lastOk: Number(localStorage.getItem('sync-last-ok')) || null, error: null };
const listeners = new Set<() => void>();
const set = (p: Partial<SyncState>) => { state = { ...state, ...p }; listeners.forEach(l => l()); };
export const useSync = () => useSyncExternalStore(cb => { listeners.add(cb); return () => listeners.delete(cb); }, () => state);

let running: Promise<void> | null = null;
let again = false;
let applying = false;

export async function syncNow(): Promise<void> {
  if (!state.session) return;
  if (!navigator.onLine) { set({ status: 'offline' }); return; }
  if (running) { again = true; return running; }
  running = (async () => {
    set({ status: 'syncing', error: null });
    try {
      applying = true;
      await syncOnce(supabaseRemote(state.session!));
      const now = Date.now();
      localStorage.setItem('sync-last-ok', String(now));
      set({ status: 'idle', lastOk: now });
    } catch (e) {
      logError(e);
      set({ status: navigator.onLine ? 'error' : 'offline', error: (e as Error).message });
    } finally {
      applying = false;
      running = null;
      if (again) { again = false; void syncNow(); }
    }
  })();
  return running;
}

let timer: number | undefined;
/** Depois de qualquer alteração local, espera 4 s e envia (junta várias alterações seguidas). */
function schedule() {
  if (applying || !state.session) return;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void syncNow(), 4000);
}

export function startSync() {
  supabase.auth.getSession().then(({ data }) => onSession(data.session));
  supabase.auth.onAuthStateChange((_ev, session) => onSession(session));
  Dexie.on('storagemutated', schedule);
  window.addEventListener('online', () => void syncNow());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void syncNow(); else if (state.session) void syncNow(); });
  window.setInterval(() => { if (document.visibilityState === 'visible') void syncNow(); }, 5 * 60 * 1000);
}

function onSession(session: Session | null) {
  const before = state.session?.user.id;
  set({ session, email: session?.user.email ?? null, status: session ? 'idle' : 'off' });
  if (session && before !== session.user.id) void syncNow();
}

export async function signOut() {
  await supabase.auth.signOut();
  resetMeta();
  localStorage.removeItem('sync-last-ok');
  set({ session: null, email: null, status: 'off', lastOk: null });
}

export const hasEverSynced = () => readMeta().lastPush > 0;
