// Som, tela acesa, armazenamento persistente e registro de erros.

let ac: AudioContext | null = null;
let out: AudioNode | null = null;   // compressor + ganho: deixa o bipe alto sem distorcer
let voiceOk = false;

/** Precisa ser chamado num toque (o iPhone só libera áudio após interação). */
export function ensureAudio() {
  try {
    // Safari 17+: tocar por cima da música (Spotify abaixa, não para)
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = 'transient';
    if (!ac) {
      const A = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (A) {
        ac = new A();
        const comp = ac.createDynamicsCompressor(), g = ac.createGain();
        comp.threshold.value = -18; comp.ratio.value = 6; g.gain.value = 1.6;
        comp.connect(g); g.connect(ac.destination); out = comp;
      }
    }
    if (ac && ac.state === 'suspended') void ac.resume();
    // o iPhone só libera a voz depois de um toque: fala "nada" uma vez
    if (!voiceOk && 'speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); voiceOk = true; }
  } catch (e) { logError(e); }
}

export type Chime = 'block' | 'rest' | 'end' | 'tick';
/** Bipes. 'block' toca o par duas vezes (troca de bloco não passa despercebida); 'tick' = contagem 3-2-1. */
export function chime(kind: Chime) {
  if (!ac || !out) return;
  if (ac.state === 'suspended') void ac.resume();
  const now = ac.currentTime;
  const seq: [number, number][] = kind === 'end' ? [[659, 0], [784, 0.13], [988, 0.26], [1319, 0.39], [1319, 0.7]]
    : kind === 'rest' ? [[784, 0], [1046, 0.13], [784, 0.4], [1046, 0.53]]
    : kind === 'tick' ? [[1046, 0]]
    : [[880, 0], [1318, 0.14], [880, 0.45], [1318, 0.59]];
  const len = kind === 'tick' ? 0.15 : 0.32;
  seq.forEach(([f, d]) => {
    const t = now + d;
    // duas ondas juntas (quadrada + triangular) cortam melhor o barulho da academia
    for (const type of ['square', 'triangle'] as OscillatorType[]) {
      const o = ac!.createOscillator(), g = ac!.createGain();
      o.type = type; o.frequency.value = f;
      const peak = type === 'square' ? 0.22 : 0.7;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(out!); o.start(t); o.stop(t + len + 0.02);
    }
  });
  if ('vibrate' in navigator) navigator.vibrate(kind === 'end' ? [120, 80, 120] : 120); // Android; iPhone ignora
}

/** Voz em português (ex.: "Agora: corrida, 7,5 quilômetros por hora"). Fala depois do bipe. */
export function speak(text: string, delayMs = 900) {
  if (!('speechSynthesis' in window)) return;
  setTimeout(() => {
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'pt-BR'; u.rate = 1.02; u.volume = 1;
      const v = speechSynthesis.getVoices().find(x => x.lang.replace('_', '-').toLowerCase().startsWith('pt-br'));
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) { logError(e); }
  }, delayMs);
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
