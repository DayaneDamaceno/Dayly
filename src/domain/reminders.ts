import { addDays, diffDays, dow, parse, type Iso } from './dates';
import { SNAME, type SessionKey } from './plan';
import type { CyclePred } from './cycle';

export interface RemindPrefs { water: boolean; weigh: boolean; train: boolean; cycle: boolean; week: boolean; trainHour: number }
export const DEFAULT_REMIND: RemindPrefs = { water: true, weigh: true, train: true, cycle: true, week: true, trainHour: 18 };
export interface Reminder { at: number; title: string; body: string; tag: string }

export interface PlanInput {
  now: number;
  today: Iso;
  prefs: RemindPrefs;
  planStart: Iso;
  weighDay: number;
  /** sessões de cada dia dos próximos 7 (índice 0 = hoje) */
  sessions: SessionKey[][];
  startedToday: boolean;
  weighedToday: boolean;
  waterLastAt: number | null;  // ms do último registro de água hoje
  waterMl: number;
  waterGoal: number;
  cycle: CyclePred;
}

const WATER_SLOTS = [10, 12, 14, 16, 18, 20];
const L = (ml: number) => (ml / 1000).toFixed(1).replace('.', ',');
const at = (d: Iso, h: number, m = 0) => { const x = parse(d); x.setHours(h, m, 0, 0); return x.getTime(); };

/** Lembretes dos próximos 7 dias (água só hoje e amanhã). Silêncio antes das 7h e depois das 21h. */
export function planReminders(x: PlanInput): Reminder[] {
  const out: Reminder[] = [];
  const p = x.prefs;
  for (let i = 0; i < 7; i++) {
    const d = addDays(x.today, i);
    const ss = x.sessions[i] || [];
    if (p.train && ss.length && d >= x.planStart && !(i === 0 && x.startedToday)) {
      const names = ss.map(k => SNAME[k].replace(/^Treino (\w) · .*/, 'Treino $1')).join(' + ');
      out.push({ at: at(d, p.trainHour), title: 'Hoje: ' + names, body: 'Bora? Se hoje não der, o treino leve de 30 min também conta.', tag: 'treino' });
    }
    if (p.weigh && dow(d) === x.weighDay && !(i === 0 && x.weighedToday)) {
      out.push({ at: at(d, 7, 30), title: 'Dia de se pesar', body: 'Em jejum, depois do banheiro, mesma balança. Leva 10 segundos.', tag: 'peso' });
    }
    if (p.water && i < 2 && !(i === 0 && x.waterMl >= x.waterGoal)) {
      for (const h of WATER_SLOTS) {
        const t = at(d, h);
        if (i === 0 && x.waterLastAt && x.waterLastAt > t - 2 * 3600_000) continue; // bebeu há menos de 2 h
        out.push({ at: t, title: 'Água 💧', body: i === 0 ? 'Você está em ' + L(x.waterMl) + ' de ' + L(x.waterGoal) + ' L. Um copo agora?' : 'Um copo agora ajuda a chegar nos ' + L(x.waterGoal) + ' L.', tag: 'agua' });
      }
    }
    if (p.week && dow(d) === 0 && d > x.planStart) {
      out.push({ at: at(d, 8), title: 'Resumo da semana', body: 'Sua semana passada está no Progresso, com um ajuste para esta.', tag: 'semana' });
    }
  }
  const c = x.cycle;
  if (p.cycle && c.has && !c.inPeriod) {
    const before = addDays(c.next, -2);
    if (diffDays(x.today, before) >= 0) out.push({ at: at(before, 9), title: 'Menstruação em 2 dias', body: 'Previsão pelo seu histórico. Vale deixar o absorvente na bolsa.', tag: 'ciclo' });
    if (diffDays(x.today, c.next) >= 0) out.push({ at: at(c.next, 9), title: 'Menstruação prevista para hoje', body: 'Se começar, marque no app: a previsão aprende com você.', tag: 'ciclo' });
  }
  return out.filter(r => r.at > x.now && r.at < x.now + 8 * 86400_000).sort((a, b) => a.at - b.at);
}
