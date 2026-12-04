import { addDays, diffDays, type Iso } from './dates';

/** Uma menstruação registrada. days = null enquanto não marcou o fim. */
export interface Period { start: Iso; days: number | null }

export interface CyclePred {
  has: boolean;          // tem pelo menos um registro
  learned: number;       // quantos ciclos completos entraram na média
  len: number;           // duração média prevista do ciclo
  sd: number;            // variação (desvio) usada na janela
  perLen: number;        // duração média do fluxo
  lens: number[];        // ciclos usados (mais antigo → mais recente)
  last: Period | null;
  day: number;           // dia do ciclo hoje (1 = primeiro dia da menstruação)
  next: Iso;             // próxima prevista
  daysTo: number;        // dias até a próxima (negativo = atrasada)
  late: number;
  win: number;           // ± dias da janela
  ovu: Iso;              // ovulação estimada (14 dias antes da próxima)
  inPeriod: boolean;
  ongoing: boolean;      // começou e ainda não marcou o fim
  phase: 'menstruação' | 'fase folicular' | 'ovulação (estimada)' | 'fase lútea' | '';
}

export const sortPeriods = (p: Period[]) => p.slice().sort((a, b) => a.start.localeCompare(b.start));

/**
 * Previsão que aprende: média ponderada dos últimos 6 ciclos (os recentes pesam mais),
 * janela = desvio-padrão. Sem histórico, usa 28 dias ± 3.
 */
export function predict(periods: Period[], today: Iso): CyclePred {
  const per = sortPeriods(periods);
  const lens: number[] = [];
  for (let i = 1; i < per.length; i++) {
    const L = diffDays(per[i - 1].start, per[i].start);
    if (L >= 18 && L <= 45) lens.push(L); // fora disso, provavelmente faltou registrar um mês
  }
  const recent = lens.slice(-6);
  let avg = 28, sd = 3;
  if (recent.length) {
    let ws = 0, sm = 0;
    recent.forEach((L, i) => { ws += i + 1; sm += L * (i + 1); });
    avg = sm / ws;
    const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
    sd = recent.length > 1 ? Math.sqrt(recent.reduce((a, b) => a + (b - mean) ** 2, 0) / recent.length) : 3;
  }
  const flows = per.filter(p => p.days).map(p => p.days as number).slice(-6);
  const perLen = flows.length ? Math.round(flows.reduce((a, b) => a + b, 0) / flows.length) : 5;
  const len = Math.round(avg);
  const last = per[per.length - 1] || null;
  if (!last) return { has: false, learned: 0, len, sd, perLen, lens: [], last: null, day: 0, next: today, daysTo: 0, late: 0, win: 3, ovu: today, inPeriod: false, ongoing: false, phase: '' };

  const day = diffDays(last.start, today) + 1;
  // se passou de um ciclo inteiro sem registro, projeta para o próximo ciclo provável
  let next = addDays(last.start, len);
  let daysTo = diffDays(today, next);
  const ongoing = !last.days && day <= 10;
  const inPeriod = ongoing || (day >= 1 && day <= (last.days || 0));
  const late = daysTo < 0 ? -daysTo : 0;
  if (late > 21) { // provavelmente esqueceu de registrar: não fica dizendo "atrasada 40 dias"
    while (diffDays(today, next) < 0) next = addDays(next, len);
    daysTo = diffDays(today, next);
  }
  const ovu = addDays(next, -14);
  const od = diffDays(today, ovu);
  const phase = inPeriod ? 'menstruação' : Math.abs(od) <= 1 ? 'ovulação (estimada)' : od > 1 ? 'fase folicular' : 'fase lútea';
  return { has: true, learned: recent.length, len, sd, perLen, lens: recent, last, day, next, daysTo, late: late > 21 ? 0 : late, win: Math.max(1, Math.round(sd)), ovu, inPeriod, ongoing, phase };
}

export type Mark = 'start' | 'per' | 'pred' | 'ovu' | 'fert';

/** Marcas do calendário: registradas, previstas (3 ciclos à frente), ovulação e janela fértil estimadas. */
export function calendarMarks(periods: Period[], p: CyclePred, today: Iso): Record<Iso, Mark> {
  const m: Record<Iso, Mark> = {};
  for (const x of sortPeriods(periods)) {
    const n = x.days || Math.max(1, Math.min(diffDays(x.start, today) + 1, 10));
    for (let k = 0; k < n; k++) m[addDays(x.start, k)] = k === 0 ? 'start' : 'per';
  }
  if (!p.has) return m;
  for (let c = 0; c < 3; c++) {
    const ns = addDays(p.next, c * p.len), ov = addDays(ns, -14);
    for (let k = -5; k <= 0; k++) { const d = addDays(ov, k); if (!m[d] && d >= today) m[d] = k === 0 ? 'ovu' : 'fert'; }
    for (let k = 0; k < p.perLen; k++) { const d = addDays(ns, k); if (!m[d] && d >= today) m[d] = 'pred'; }
  }
  return m;
}

/** Retenção: dos 5 dias antes da menstruação até o 2º dia dela, a balança costuma subir. */
export function retentionDay(periods: Period[], date: Iso): boolean {
  for (const x of periods) {
    const d = diffDays(x.start, date);
    if (d >= -5 && d <= 1) return true;
  }
  return false;
}

const pl = (n: number, s: string, p: string) => n + ' ' + (n === 1 ? s : p);

/** Texto curto do Hoje. */
export function pillText(p: CyclePred): string {
  if (!p.has) return '';
  if (p.inPeriod) return 'Dia ' + p.day + ' da menstruação';
  if (p.late) return 'Atrasada ' + pl(p.late, 'dia', 'dias');
  if (p.daysTo === 0) return 'Menstruação prevista para hoje';
  if (p.daysTo <= 7) return 'Menstruação em ' + pl(p.daysTo, 'dia', 'dias');
  return 'Dia ' + p.day + ' do ciclo';
}
