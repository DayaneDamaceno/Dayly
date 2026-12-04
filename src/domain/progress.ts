import type { Workout } from './workout';
import type { FoodItem } from './food';

/** Intensidade do dia para o mapa (0–4): séries × 3 + minutos de cardio + aquecimento × 2. */
export function dayLevel(w: Workout | undefined): number {
  if (!w) return 0;
  let sets = 0, cardioMin = 0, warm = 0;
  for (const e of w.entries) {
    if (e.kind === 'block') sets += e.done.filter(Boolean).length;
    else if (e.kind === 'warm') warm += e.done ? 1 : 0;
    else if (e.done) cardioMin += Math.round((e.sec || (e.dur || 20) * 60) / 60);
  }
  const score = sets * 3 + cardioMin + warm * 2;
  return score === 0 ? 0 : score < 15 ? 1 : score < 35 ? 2 : score < 55 ? 3 : 4;
}
export const LEVEL_COLORS = ['#FFFFFF', '#DCE6FD', '#9DBBF5', '#5A86E8', '#1D3F99'];

/** Tendência: média das últimas 3 pesagens (tira o ruído de um dia para o outro). */
export function trend(ws: { date: string; kg: number }[]) {
  return ws.map((w, i) => {
    const win = ws.slice(Math.max(0, i - 2), i + 1);
    return { ...w, avg: win.reduce((a, b) => a + b.kg, 0) / win.length };
  });
}

/**
 * Meta de calorias. O gasto do dia a dia (sem o treino, que entra à parte no saldo) é o gasto em repouso × 1,3;
 * a meta tira 20% disso, nunca abaixo do gasto em repouso nem de 1.200 kcal. Arredondada de 50 em 50.
 */
const goalFromBmr = (bmr: number) => Math.max(1200, Math.round(bmr / 50) * 50, Math.round((bmr * 1.3 * 0.8) / 50) * 50);

/** Katch-McArdle, pela massa magra da bioimpedância (mais preciso). */
export function kcalFromLean(leanKg: number) {
  const bmr = Math.round(370 + 21.6 * leanKg);
  return { bmr, goal: goalFromBmr(bmr) };
}

/** Mifflin-St Jeor para mulheres, por peso, altura e idade (quando ainda não tem bioimpedância). */
export function kcalFromBody(kg: number, cm: number, age: number) {
  const bmr = Math.round(10 * kg + 6.25 * cm - 5 * age - 161);
  return { bmr, goal: goalFromBmr(bmr) };
}

export type KcalCalc = { bmr: number; goal: number; by: 'bio' | 'dados' };
/** Usa a bioimpedância se tiver; se não, peso + altura + idade; sem altura ou idade, não calcula. */
export function kcalCalc(kg: number, cm: number, age: number, lean?: number): KcalCalc | null {
  if (lean && lean > 20) return { ...kcalFromLean(lean), by: 'bio' };
  if (cm >= 120 && age >= 14) return { ...kcalFromBody(kg, cm, age), by: 'dados' };
  return null;
}

export interface WeekInput {
  trainDone: number; trainGoal: number;
  food: { date: string; items: FoodItem[] }[];   // dias com algo registrado
  water: { date: string; ml: number }[];
  weights: { date: string; kg: number }[];       // pesagens até o fim da semana
  pGoal: number; wGoal: number; kcalGoal: number;
}
export interface WeekSummary { rows: [string, string][]; tip: string }

const fmt = (n: number) => n.toLocaleString('pt-BR');
const kg1 = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(1).replace('.', ',') + ' kg';

/** Resumo da semana com uma dica só: a que mais faz diferença. */
export function weekSummary(x: WeekInput): WeekSummary {
  const days = x.food.filter(d => d.items.length);
  const kcal = days.map(d => d.items.reduce((a, b) => a + b.kcal, 0));
  const prot = days.map(d => d.items.reduce((a, b) => a + b.p, 0));
  const avg = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
  const wDays = x.water.filter(d => d.ml > 0);
  const rows: [string, string][] = [['Treinos', x.trainDone + ' de ' + x.trainGoal]];
  if (days.length) {
    rows.push(['Calorias (média de ' + days.length + (days.length === 1 ? ' dia)' : ' dias)'), fmt(Math.round(avg(kcal))) + ' kcal']);
    rows.push(['Proteína (média)', Math.round(avg(prot)) + ' g de ' + x.pGoal]);
  }
  if (wDays.length) rows.push(['Água (média)', (avg(wDays.map(d => d.ml)) / 1000).toFixed(1).replace('.', ',') + ' L']);
  const t = trend(x.weights);
  if (t.length >= 2) rows.push(['Peso (tendência)', kg1(t[t.length - 1].avg - t[Math.max(0, t.length - 3)].avg)]);

  const lowP = prot.filter(p => p < x.pGoal * 0.85).length;
  let tip: string;
  if (x.trainDone < x.trainGoal - 1) tip = 'Faltaram treinos. Se a semana aperta, o treino leve de 30 min ainda conta: melhor que zero, sempre.';
  else if (days.length >= 3 && lowP >= Math.ceil(days.length / 2)) tip = 'A proteína ficou abaixo da meta em ' + lowP + ' de ' + days.length + ' dias. Ovo no café ou iogurte grego no lanche somam 6–13 g cada.';
  else if (wDays.length >= 3 && avg(wDays.map(d => d.ml)) < x.wGoal * 0.75) tip = 'A água ficou abaixo da meta. Deixe uma garrafa à vista e use o "+ Copo" do Hoje.';
  else if (days.length && days.length < 4) tip = 'Registrou a comida em ' + days.length + ' dias. Com "Repetir ontem" e favoritos, leva segundos.';
  else if (days.length >= 3 && avg(kcal) > x.kcalGoal * 1.15) tip = 'As calorias passaram da meta na média. Os lanches do "Bateu fome?" ajudam a segurar sem passar fome.';
  else tip = 'Semana consistente. Mantenha o ritmo: constância vale mais que perfeição.';
  return { rows, tip };
}
