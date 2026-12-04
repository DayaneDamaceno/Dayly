import { describe, expect, it } from 'vitest';
import { DEFAULT_REMIND, planReminders, type PlanInput } from './reminders';
import { predict } from './cycle';
import { parse } from './dates';

const t = (d: string, h: number, m = 0) => { const x = parse(d); x.setHours(h, m, 0, 0); return x.getTime(); };
// sexta 4/12, 11h; semana: sex D, sáb R2+C, dom R3, seg B …
const base: PlanInput = {
  now: t('2026-12-04', 11), today: '2026-12-04', prefs: DEFAULT_REMIND, planStart: '2026-11-30', weighDay: 3,
  sessions: [['D'], ['R2', 'C'], ['R3'], ['B'], [], [], ['A', 'R1']],
  startedToday: false, weighedToday: false, waterLastAt: null, waterMl: 0, waterGoal: 2600, cycle: predict([], '2026-12-04')
};

describe('lembretes', () => {
  it('treino no horário escolhido, só em dia de treino', () => {
    const r = planReminders(base).filter(x => x.tag === 'treino');
    expect(r[0]).toMatchObject({ at: t('2026-12-04', 18), title: 'Hoje: Treino D' });
    expect(r.map(x => x.title)).toContain('Hoje: Corrida 2 + Treino C');
    expect(r).toHaveLength(5);
  });
  it('não lembra o treino de hoje se já começou', () => {
    expect(planReminders({ ...base, startedToday: true }).filter(x => x.tag === 'treino')[0].at).toBe(t('2026-12-05', 18));
  });
  it('água: só horários futuros, pula 2 h depois de beber, para ao bater a meta', () => {
    const w = planReminders({ ...base, waterLastAt: t('2026-12-04', 10, 50) }).filter(x => x.tag === 'agua');
    expect(w[0].at).toBe(t('2026-12-04', 14)); // 12h pulado (bebeu 10h50), 10h já passou
    expect(w.filter(x => x.at < t('2026-12-05', 0))).toHaveLength(4);
    const done = planReminders({ ...base, waterMl: 2600 }).filter(x => x.tag === 'agua');
    expect(done[0].at).toBe(t('2026-12-05', 10));
  });
  it('pesagem no dia de pesar às 7h30', () => {
    expect(planReminders(base).find(x => x.tag === 'peso')!.at).toBe(t('2026-12-10', 7, 30)); // quinta
  });
  it('ciclo: 2 dias antes e no dia', () => {
    const cycle = predict([{ start: '2026-11-12', days: 5 }], '2026-12-04'); // próxima 10/12
    const c = planReminders({ ...base, cycle }).filter(x => x.tag === 'ciclo');
    expect(c.map(x => x.at)).toEqual([t('2026-12-08', 9), t('2026-12-10', 9)]);
  });
  it('desligar tira tudo', () => {
    const off = { water: false, weigh: false, train: false, cycle: false, week: false, trainHour: 18 };
    expect(planReminders({ ...base, prefs: off })).toEqual([]);
  });
});
