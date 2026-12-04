// Lembretes por notificação (Web Push). No iPhone: só com o app instalado na Tela de Início (iOS 16.4+).
import { supabase } from './sync/supabase';
import { isStandalone, logError } from './device';
import type { Reminder } from './domain/reminders';

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const fromB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));

async function api(path: string, body: unknown = {}) {
  const { data } = await supabase.auth.getSession();
  const tk = data.session?.access_token;
  if (!tk) throw new Error('Entre no backup para usar os lembretes.');
  const r = await fetch('/api/push/' + path, { method: 'POST', headers: { authorization: 'Bearer ' + tk, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = (await r.json().catch(() => ({}))) as { error?: string; status?: number; ok?: boolean; scheduled?: number };
  if (!r.ok) throw new Error(j.error || 'Erro ' + r.status + ' no servidor.');
  return j;
}

export async function currentSub(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

/** Precisa ser chamado direto do toque no botão (o iPhone exige). */
export async function enablePush(): Promise<void> {
  if (!pushSupported()) throw new Error(isStandalone() ? 'Este iPhone não aceita notificações de app da web (precisa iOS 16.4 ou mais novo).' : 'No iPhone, as notificações só funcionam com o app instalado na Tela de Início.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Notificações bloqueadas. Para liberar: Ajustes do iPhone → Notificações → Dayly.');
  const k = (await fetch('/api/push/key').then(r => r.json()).catch(() => ({}))) as { key?: string; error?: string };
  if (!k.key) throw new Error(k.error || 'Servidor de lembretes fora do ar.');
  const reg = await navigator.serviceWorker.ready;
  const old = await reg.pushManager.getSubscription();
  if (!old) await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(k.key) });
  localStorage.setItem('push-on', '1');
  localStorage.removeItem('push-last');
}

export async function disablePush() {
  await api('off').catch(logError);
  const s = await currentSub();
  await s?.unsubscribe();
  localStorage.removeItem('push-on');
  localStorage.removeItem('push-last');
}

export const testPush = () => api('test');

/** Avisos do cardio em andamento (lista separada dos lembretes; [] cancela). Sem lembretes ligados, não faz nada. */
export async function syncCardio(items: { at: number; title: string; body: string; tag: string }[]) {
  if (!localStorage.getItem('push-on')) return null;
  return api('cardio', { items });
}

/** Manda a lista só se mudou (ou a cada 6 h, para a janela de 7 dias andar). */
export async function syncReminders(items: Reminder[]) {
  if (!localStorage.getItem('push-on')) return null;
  const sub = await currentSub();
  if (!sub) { localStorage.removeItem('push-on'); return null; }
  const hash = JSON.stringify(items);
  const last = JSON.parse(localStorage.getItem('push-last') || '{}') as { hash?: string; at?: number };
  if (last.hash === hash && Date.now() - (last.at || 0) < 6 * 3600_000) return null;
  const r = await api('sync', { subscription: sub.toJSON(), items });
  localStorage.setItem('push-last', JSON.stringify({ hash, at: Date.now() }));
  return r;
}
