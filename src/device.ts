// Som, tela acesa, armazenamento persistente e registro de erros.

let ac: AudioContext | null = null;

/** Precisa ser chamado num toque (o iPhone só libera áudio após interação). */
export function ensureAudio() {
  try {
    // Safari 17+: tocar por cima da música (Spotify abaixa, não para)
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = 'transient';
    if (!ac) {
      const A = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (A) ac = new A();
    }
    if (ac && ac.state === 'suspended') void ac.resume();
  } catch (e) { logError(e); }
}

export type Chime = 'block' | 'rest' | 'end';
export function chime(kind: Chime) {
  if (!ac) return;
  const now = ac.currentTime;
  const notes = kind === 'end' ? [659, 784, 988, 1319] : kind === 'rest' ? [784, 1046] : [880, 1318];
  notes.forEach((f, i) => {
    const o = ac!.createOscillator(), g = ac!.createGain(), t = now + i * 0.11;
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    o.connect(g); g.connect(ac!.destination); o.start(t); o.stop(t + 0.4);
  });
  if ('vibrate' in navigator) navigator.vibrate(kind === 'end' ? [120, 80, 120] : 120); // Android; iPhone ignora
}

let lock: WakeLockSentinel | null = null;
export async function keepAwake(on: boolean) {
  try {
    if (on && !lock && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } else if (!on && lock) { await lock.release(); lock = null; }
  } catch (e) { logError(e); }
}

export async function persistStorage(): Promise<boolean> {
  try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch { return false; }
}

const KEY = 'dayly-erros';
export function logError(e: unknown) {
  try {
    const list: string[] = JSON.parse(localStorage.getItem(KEY) || '[]');
    const msg = e instanceof Error ? e.message + (e.stack ? '\n' + e.stack.split('\n').slice(0, 3).join('\n') : '') : String(e);
    list.unshift(new Date().toLocaleString('pt-BR') + ' · ' + msg);
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 30)));
  } catch { /* nada */ }
}
export const readErrors = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
export const clearErrors = () => localStorage.removeItem(KEY);
export function installErrorLog() {
  window.addEventListener('error', ev => logError(ev.error || ev.message));
  window.addEventListener('unhandledrejection', ev => logError(ev.reason));
}

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
