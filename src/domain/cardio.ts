import { HIIT, hiitRounds, run } from './plan';

export type CardioKind = 'run' | 'hiit' | 'free';
export type Machine = 'esteira' | 'bike';
/** leve: do treino leve (cólica, cansaço) — só caminhada, sem corrida. */
export interface CardioSel { ck: CardioKind; key?: 'R1' | 'R2' | 'R3' | 'C'; dur?: number; leve?: boolean }

export interface Block {
  title: string;
  target: string;
  sec: number;
  zone: 1 | 2 | 3;      // 1 leve · 2 médio · 3 forte
  met: number;          // gasto relativo (MET)
  color: string;
}

const dec1 = (v: number) => v.toFixed(1).replace('.', ',');

/** Monta os blocos de um cardio. z1/z3 = velocidades calibradas da esteira (km/h). */
export function cardioBlocks(sel: CardioSel, machine: Machine, w: number, z1: number, z3: number): Block[] {
  const bike = machine === 'bike';
  const Z1 = (title?: string, sec = 0): Block => ({
    title: title || (bike ? 'Pedal leve · Z1' : 'Caminhada · Z1'),
    target: bike ? 'Carga 3 · conversa normal' : dec1(z1) + ' km/h · conversa normal',
    sec, zone: 1, met: bike ? 4 : 3.5, color: '#DCE0D6'
  });
  const Z3 = (title?: string, sec = 0): Block => ({
    title: title || (bike ? 'Pedal forte · Z3' : 'Corrida · Z3'),
    target: bike ? 'Carga 6–7 · 85 rpm · fala com dificuldade' : dec1(z3) + ' km/h · fala com dificuldade',
    sec, zone: 3, met: bike ? 7 : Math.max(7, z3 + 0.3), color: '#2B5BD7'
  });

  if (sel.ck === 'run' && sel.key && sel.key !== 'C') {
    const r = run(sel.key, w);
    const out = [Z1(bike ? 'Aquecimento · Z1' : 'Aquecimento · caminhada Z1', 300)];
    if (r.prova) out.push(Z3('Corrida contínua · 3 km', Math.round((3 / z3) * 3600)));
    else for (let i = 0; i < r.n; i++) { out.push(Z3(undefined, r.work)); out.push(Z1(undefined, r.rest)); }
    out.push(Z1('Desaquecer · Z1', 300));
    return out;
  }
  if (sel.ck === 'hiit') {
    const rounds = hiitRounds(w), out: Block[] = [];
    for (let r = 0; r < rounds; r++) for (let k = 0; k < 8; k++) {
      out.push({ title: HIIT[k % 4], target: 'Rodada ' + (r + 1) + ' de ' + rounds + ' · 20 s', sec: 20, zone: 3, met: 4.5, color: '#2B5BD7' });
      out.push({ title: 'Pausa', target: 'Respira · 10 s', sec: 10, zone: 1, met: 2.5, color: '#DCE0D6' });
    }
    return out;
  }
  const dur = sel.dur || 20, warm = dur < 20 ? 3 : 5, cool = dur < 20 ? 2 : 5;
  const n = Math.max(1, Math.round((dur - warm - cool) / 5));
  if (sel.leve) {
    // treino leve: alterna caminhada tranquila e um pouco mais rápida, nunca corrida
    const fast: Block = { title: bike ? 'Pedal um pouco mais firme' : 'Caminhada mais rápida', target: bike ? 'Carga 3–4 · ainda conversa' : dec1(Math.min(z1 + 0.5, 6)) + ' km/h · ainda conversa', sec: 120, zone: 2, met: bike ? 4.5 : 4, color: '#9DBBF5' };
    const out = [Z1('Aquecimento · caminhada leve', warm * 60)];
    for (let i = 0; i < n; i++) { out.push({ ...fast }); out.push(Z1(bike ? 'Pedal leve' : 'Caminhada leve', 180)); }
    out.push(Z1('Desaquecer', cool * 60));
    return out;
  }
  const M: Block = { title: bike ? 'Ritmo médio' : 'Andar rápido', target: bike ? 'Carga 4 · 80 rpm' : dec1(Math.min(z1 + 0.7, z3 - 1)) + ' km/h', sec: 180, zone: 2, met: bike ? 5.5 : 4.3, color: '#9DBBF5' };
  const out = [Z1('Aquecimento', warm * 60)];
  for (let i = 0; i < n; i++) { out.push(Z3(undefined, 120)); out.push({ ...M }); }
  out.push(Z1('Desaquecer', cool * 60));
  return out;
}

export const totalSec = (b: Block[]) => b.reduce((a, x) => a + x.sec, 0);

/** Em qual bloco está no segundo t, e quanto falta nele. */
export function position(blocks: Block[], t: number) {
  let start = 0;
  for (let i = 0; i < blocks.length; i++) {
    if (t < start + blocks[i].sec) return { idx: i, start, left: start + blocks[i].sec - t };
    start += blocks[i].sec;
  }
  const last = blocks.length - 1;
  return { idx: last, start: start - blocks[last].sec, left: 0 };
}

/** kcal até o segundo t (MET × kg × horas). */
export function kcalUntil(blocks: Block[], t: number, kg: number) {
  let acc = 0, start = 0;
  for (const b of blocks) {
    const s = Math.min(Math.max(t - start, 0), b.sec);
    acc += (b.met * kg * s) / 3600;
    start += b.sec;
  }
  return Math.round(acc);
}

/** Duração falada: "2 minutos", "30 segundos", "1 minuto e meio". */
export function durWords(s: number) {
  if (s < 60) return s + ' segundos';
  const m = Math.floor(s / 60), r = s % 60;
  const mm = m === 1 ? '1 minuto' : m + ' minutos';
  return r === 0 ? mm : r === 30 ? mm + ' e meio' : mm + ' e ' + r + ' segundos';
}

/** O que a voz fala na troca de bloco: "Agora: corrida. 7,5 quilômetros por hora. 2 minutos." */
export function announce(b: Block) {
  const title = b.title.replace(/ · Z\d$/, '').replace(/ · /g, ', ');
  const target = b.target.replace(/km\/h/g, 'quilômetros por hora').replace(/ · /g, '. ');
  return 'Agora: ' + title + '. ' + target + '. ' + durWords(b.sec) + '.';
}

/** Avisos por notificação para cada troca (servem com a tela bloqueada). t = segundo atual; now = relógio. */
export function cardioPushes(blocks: Block[], t: number, now: number) {
  const out: { at: number; title: string; body: string; tag: string }[] = [];
  let start = 0;
  blocks.forEach((b, i) => {
    if (start > t) out.push({ at: now + (start - t) * 1000, title: 'Agora: ' + b.title.replace(/ · Z\d$/, ''), body: b.target + ' · ' + durWords(b.sec), tag: 'cardio-' + i });
    start += b.sec;
  });
  if (start > t) out.push({ at: now + (start - t) * 1000, title: 'Cardio concluído! 🎉', body: 'Abra o app para marcar como feito.', tag: 'cardio-fim' });
  return out;
}

export const fmt = (s: number) => Math.floor(s / 60) + ':' + String(Math.max(0, s % 60)).padStart(2, '0');

/** Um cardio em andamento. O tempo vem do relógio: base + (agora − startedAt), então não se perde se o app pausar. */
export interface CardioRun {
  date: string;
  sel: CardioSel;
  machine: Machine;
  entryId: string | null;   // item do treino de hoje que fica "feito" no fim
  base: number;             // segundos acumulados até a última pausa
  startedAt: number | null; // ms; null = pausado
  calAt: number;            // bloco em que já respondeu "como foi o tiro"
  done?: boolean;
}

export const elapsedOf = (r: CardioRun, now: number, total: number) =>
  Math.min(total, Math.floor(r.base + (r.startedAt ? (now - r.startedAt) / 1000 : 0)));

/** Pergunta "como foi esse tiro?" no começo da caminhada que vem depois de um tiro (só na esteira). */
export function askCalibration(r: CardioRun, blocks: Block[], idx: number) {
  return r.sel.ck === 'run' && r.machine === 'esteira' && idx > 0 && idx < blocks.length - 1
    && blocks[idx - 1].zone === 3 && blocks[idx].zone === 1 && r.calAt !== idx;
}

export type Feel = 'facil' | 'ok' | 'pesado';
export const calibrate = (z3: number, f: Feel) =>
  Math.max(6, Math.min(10, Math.round((z3 + (f === 'facil' ? 0.3 : f === 'pesado' ? -0.3 : 0)) * 10) / 10));
