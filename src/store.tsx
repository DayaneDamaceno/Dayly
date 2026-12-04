import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, del, readSettings, setSetting, type DayFood, type DayWater, type PeriodRec, type Settings, type WeekRec } from './db';
import { predict } from './domain/cycle';
import { FOODS, mealAt, proteinGoal, waterGoal, type Food, type FoodItem, type MealId } from './domain/food';
import { addDays, dow, mondayOf, todayIso } from './domain/dates';
import { EQUIP, REPS, type SessionKey } from './domain/plan';
import { defaultWeek, findPending, planFinished, weekIndex, type WeekState } from './domain/schedule';
import type { CardioRun } from './domain/cardio';
import { workoutBurn, type BurnCtx } from './domain/burn';
import { kcalCalc } from './domain/progress';
import { routineEntries, type Routine } from './domain/routines';
import { buildEntries, hasProgress, type Equip, type LoadRec, type Mode, type Workout } from './domain/workout';

export type Tab = 'hoje' | 'treino' | 'cardio' | 'comida' | 'prog';
export type Sheet = null | 'day' | 'lib' | 'swap' | 'cfg' | 'food' | 'water' | 'myfood' | 'cycle';
interface Toast { msg: string; undo?: () => void; id: number }

function useToday() {
  const [t, setT] = useState(todayIso());
  useEffect(() => {
    const f = () => setT(todayIso());
    document.addEventListener('visibilitychange', f);
    const id = setInterval(f, 60000);
    return () => { document.removeEventListener('visibilitychange', f); clearInterval(id); };
  }, []);
  return t;
}

function useStoreValue() {
  const today = useToday();
  const kv = useLiveQuery(() => db.kv.toArray(), []);
  const settings: Settings = useMemo(() => readSettings(kv), [kv]);
  const monday = mondayOf(today);
  const dayIdx = dow(today);
  const weekRec = useLiveQuery(() => db.weeks.get(monday), [monday]);
  const weekWorkouts = useLiveQuery(() => db.workouts.where('date').between(monday, addDays(monday, 6), true, true).toArray(), [monday]);
  const loadsArr = useLiveQuery(() => db.loads.toArray(), []);
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), []);
  const yesterday = addDays(today, -1);
  const dayFood = useLiveQuery(async () => (await db.food.get(today)) || null, [today]);
  const yFood = useLiveQuery(async () => (await db.food.get(yesterday)) || null, [yesterday]);
  const water7 = useLiveQuery(() => db.water.where('date').between(addDays(today, -6), today, true, true).toArray(), [today]);
  const favs = useLiveQuery(() => db.favs.toArray(), []);
  const myFoods = useLiveQuery(() => db.foods.toArray(), []);
  const periodsArr = useLiveQuery(() => db.periods.toArray(), []);
  const measures = useLiveQuery(() => db.measures.toArray(), []);
  const routines = useLiveQuery(() => db.routines.toArray(), []);
  const symptoms = useLiveQuery(async () => (await db.symptoms.get(today))?.list || [], [today]);
  const ready = kv !== undefined && weekWorkouts !== undefined && loadsArr !== undefined && weights !== undefined && dayFood !== undefined && periodsArr !== undefined;

  const wIdx = weekIndex(settings.planStart, today);
  const beforeStart = wIdx === null;
  const finishedPlan = planFinished(settings.planStart, today);
  const w = wIdx ?? 0;
  const ws: WeekState = weekRec ? { days: weekRec.days, resolved: weekRec.resolved } : defaultWeek();
  const byDate = useMemo(() => new Map((weekWorkouts || []).map(x => [x.date, x])), [weekWorkouts]);
  const doneDays = useMemo(() => {
    const s = new Set<number>();
    for (let i = 0; i < 7; i++) if (hasProgress(byDate.get(addDays(monday, i)))) s.add(i);
    return s;
  }, [byDate, monday]);
  const pending = beforeStart ? null : findPending(ws, dayIdx, doneDays);
  const todaySessions: SessionKey[] = beforeStart ? [] : ws.days[dayIdx];
  const stored = byDate.get(today);
  const workout: Workout = stored || { date: today, week: w, sessions: todaySessions, mode: 'plano', entries: buildEntries(todaySessions, 'plano', w), finished: false, updatedAt: 0 };
  const loads = useMemo(() => new Map((loadsArr || []).map(l => [l.name, l])), [loadsArr]);
  const nextReps = REPS[Math.min(11, w + 1)];

  // ---------- comida e água
  const kg = weights && weights.length ? weights[weights.length - 1].kg : 60;
  /** aparelhos valendo agora: na academia grande, tem tudo */
  const eq = useMemo(() => settings.gym === 'grande' ? Object.fromEntries(EQUIP.map(([k]) => [k, true])) as Equip : settings.equip, [settings.gym, settings.equip]);
  /** meta de calorias: pela bioimpedância, ou por peso + altura + idade; editável (kcalAuto = false) */
  const lean = useMemo(() => (measures || []).filter(m => m.kind === 'bio' && m.v.magra > 20).sort((a, b) => a.date.localeCompare(b.date)).pop()?.v.magra, [measures]);
  const age = settings.birthYear ? Number(today.slice(0, 4)) - settings.birthYear : 0;
  const kcal = kcalCalc(kg, settings.heightCm, age, lean);
  const goals = { kcal: settings.kcalAuto && kcal ? kcal.goal : settings.kcalGoal, p: proteinGoal(kg), water: waterGoal(kg) };
  /** gasto do treino: previsto e já feito hoje */
  const burnCtx: BurnCtx = useMemo(() => ({ w, kg, z1: settings.z1, z3: settings.z3, machine: settings.machine }), [w, kg, settings.z1, settings.z3, settings.machine]);
  const burn = workoutBurn(workout.entries, burnCtx);
  const allFoods: Food[] = useMemo(() => (myFoods || [] as Food[]).concat(FOODS), [myFoods]);
  const meals = dayFood?.meals || {};
  const dayItems = Object.values(meals).flatMap(m => m?.items || []);
  const eaten = { kcal: dayItems.reduce((a, b) => a + b.kcal, 0), p: Math.round(dayItems.reduce((a, b) => a + b.p, 0)) };
  const waterToday = (water7 || []).find(x => x.date === today);
  const waterMl = (waterToday?.log || []).reduce((a, b) => a + b.ml, 0);

  // ---------- ciclo
  const periods = useMemo(() => (periodsArr || []).map(p => ({ start: p.start, days: p.days })), [periodsArr]);
  const cycle = useMemo(() => predict(periods, today), [periods, today]);

  // ---------- UI
  const [tab, setTab] = useState<Tab>('hoje');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [swapTarget, setSwapTarget] = useState<{ idx: number; name: string; g: string } | null>(null);
  const [cur, setCur] = useState(0);
  const [mealId, setMealId] = useState<MealId>(() => mealAt(new Date().getHours() + new Date().getMinutes() / 60));
  const [foodPick, setFoodPick] = useState<Food | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const say = useCallback((msg: string, undo?: () => void) => {
    window.clearTimeout(toastTimer.current);
    setToast({ msg, undo, id: Date.now() });
    toastTimer.current = window.setTimeout(() => setToast(null), 4500);
  }, []);

  // ---------- descanso (por horário: não se perde se o app pausar)
  const [restEnd, setRestEnd] = useState<number | null>(null);

  // ---------- cardio guiado (fica só neste aparelho; o "feito" vai para o treino do dia)
  const [crunRaw, setCrunRaw] = useState<CardioRun | null>(() => { try { return JSON.parse(localStorage.getItem('cardio-run') || 'null'); } catch { return null; } });
  const setCrun = useCallback((r: CardioRun | null) => {
    setCrunRaw(r);
    if (r) localStorage.setItem('cardio-run', JSON.stringify(r)); else localStorage.removeItem('cardio-run');
  }, []);
  const crun = crunRaw && crunRaw.date === today ? crunRaw : null;

  // ---------- escrita
  const saveWorkout = useCallback(async (wk: Workout) => { await db.workouts.put({ ...wk, updatedAt: Date.now() }); }, []);
  const saveWeek = useCallback(async (next: WeekState) => {
    const rec: WeekRec = { monday, days: next.days, resolved: next.resolved, updatedAt: Date.now() };
    await db.weeks.put(rec);
  }, [monday]);
  const saveLoad = useCallback(async (rec: Omit<LoadRec, 'updatedAt'>) => { await db.loads.put({ ...rec, updatedAt: Date.now() }); }, []);

  /** Reorganiza a semana; se o treino de hoje não começou, ele é remontado. Com desfazer. */
  const replan = useCallback(async (next: WeekState, msg: string) => {
    const prevWeek = weekRec ? { ...weekRec } : null;
    const prevWorkout = stored ? { ...stored } : null;
    await saveWeek(next);
    if (stored && !hasProgress(stored)) await del('workouts', today);
    setCur(0);
    say(msg, async () => {
      if (prevWeek) await db.weeks.put({ ...prevWeek, updatedAt: Date.now() }); else await del('weeks', monday);
      if (prevWorkout) await db.workouts.put({ ...prevWorkout, updatedAt: Date.now() });
    });
  }, [weekRec, stored, saveWeek, today, monday, say]);

  const setMode = useCallback(async (mode: Mode | 'cardio') => {
    const prev = stored ? { ...stored } : null;
    const sessions = mode === 'cardio' ? todaySessions.filter(k => k[0] === 'R' || k === 'C') : todaySessions;
    const m: Mode = mode === 'cardio' ? 'plano' : mode;
    await saveWorkout({ date: today, week: w, sessions, mode: m, entries: buildEntries(sessions, m, w), finished: false, updatedAt: 0 });
    setCur(0); setRestEnd(null);
    say(mode === 'leve' ? 'Treino de hoje: leve' : mode === 'livre' ? 'Treino livre: escolha o exercício' : mode === 'cardio' ? 'Hoje: só o cardio' : 'Voltou ao planejado', async () => {
      if (prev) await db.workouts.put({ ...prev, updatedAt: Date.now() }); else await del('workouts', today);
    });
  }, [stored, todaySessions, saveWorkout, today, w, say]);

  /** Hoje: um treino seu no lugar do planejado (dá para desfazer). */
  const startRoutine = useCallback(async (r: Routine) => {
    const prev = stored ? { ...stored } : null;
    await saveWorkout({ date: today, week: w, sessions: todaySessions, mode: 'meu', title: r.name, entries: routineEntries(r), finished: false, updatedAt: 0 });
    setCur(0); setRestEnd(null);
    say('Treino de hoje: ' + r.name, async () => {
      if (prev) await db.workouts.put({ ...prev, updatedAt: Date.now() }); else await del('workouts', today);
    });
  }, [stored, todaySessions, saveWorkout, today, w, say]);

  const saveWeight = useCallback(async (kg: number) => {
    await db.weights.put({ date: today, kg, updatedAt: Date.now() });
    say('Peso salvo: ' + String(kg).replace('.', ',') + ' kg', () => del('weights', today));
  }, [today, say]);

  const editFood = useCallback(async (fn: (d: DayFood) => DayFood) => {
    const cur = (await db.food.get(today)) || { date: today, meals: {}, updatedAt: 0 };
    await db.food.put({ ...fn(cur), updatedAt: Date.now() });
  }, [today]);
  const editMeal = (meal: MealId, fn: (m: { items: FoodItem[]; done: boolean }) => { items: FoodItem[]; done: boolean }) =>
    (d: DayFood): DayFood => ({ ...d, meals: { ...d.meals, [meal]: fn(d.meals[meal] || { items: [], done: false }) } });

  const addFood = useCallback(async (meal: MealId, items: FoodItem[], label: string) => {
    const its = items.map(x => ({ ...x, id: Math.random().toString(36).slice(2, 10) }));
    await editFood(editMeal(meal, m => ({ ...m, items: m.items.concat(its) })));
    const uses = JSON.parse(localStorage.getItem('food-uses') || '{}') as Record<string, number>;
    its.forEach(x => { uses[x.fid] = (uses[x.fid] || 0) + 1; });
    localStorage.setItem('food-uses', JSON.stringify(uses));
    const ids = its.map(x => x.id);
    say('Adicionado: ' + label + ' · ' + its.reduce((a, b) => a + b.kcal, 0) + ' kcal', () => editFood(editMeal(meal, m => ({ ...m, items: m.items.filter(x => !ids.includes(x.id)) }))));
  }, [editFood, say]);
  const removeFood = useCallback(async (meal: MealId, item: FoodItem) => {
    await editFood(editMeal(meal, m => ({ ...m, items: m.items.filter(x => x.id !== item.id) })));
    say('Removido: ' + item.name, () => editFood(editMeal(meal, m => ({ ...m, items: m.items.concat([item]) }))));
  }, [editFood, say]);
  const setMealDone = useCallback((meal: MealId, done: boolean) => editFood(editMeal(meal, m => ({ ...m, done }))), [editFood]);

  const addWater = useCallback(async (ml: number) => {
    if (!(ml > 0 && ml <= 3000)) return;
    const d = new Date(), t = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const cur: DayWater = (await db.water.get(today)) || { date: today, log: [], updatedAt: 0 };
    const before = cur.log.reduce((a, b) => a + b.ml, 0), tot = before + ml, goal = waterGoal(kg);
    await db.water.put({ ...cur, log: cur.log.concat([{ t, ml }]), updatedAt: Date.now() });
    const L = (v: number) => (v / 1000).toFixed(1).replace('.', ',');
    say(tot >= goal && before < goal ? 'Meta de água batida! ' + L(tot) + ' L' : '+' + ml + ' ml de água · ' + L(tot) + ' L hoje', async () => {
      const c = await db.water.get(today); if (!c) return;
      const i = c.log.map(x => x.t + x.ml).lastIndexOf(t + ml);
      if (i >= 0) await db.water.put({ ...c, log: c.log.filter((_, k) => k !== i), updatedAt: Date.now() });
    });
  }, [today, kg, say]);
  const removeWater = useCallback(async (idx: number) => {
    const c = await db.water.get(today); if (!c) return;
    const gone = c.log[idx];
    await db.water.put({ ...c, log: c.log.filter((_, k) => k !== idx), updatedAt: Date.now() });
    say('Registro de ' + gone.ml + ' ml apagado', async () => {
      const n = (await db.water.get(today)) || { date: today, log: [], updatedAt: 0 };
      await db.water.put({ ...n, log: n.log.concat([gone]).sort((a, b) => a.t.localeCompare(b.t)), updatedAt: Date.now() });
    });
  }, [today, say]);

  /** Mudanças no ciclo com desfazer: guarda a lista anterior inteira (é pequena). */
  const editPeriods = useCallback(async (fn: (p: PeriodRec[]) => PeriodRec[], msg: string) => {
    const before = await db.periods.toArray();
    const after = fn(before.map(x => ({ ...x })));
    const apply = async (target: PeriodRec[]) => {
      const cur = await db.periods.toArray();
      for (const x of cur) if (!target.some(t => t.start === x.start)) await del('periods', x.start);
      const now = Date.now();
      for (const t of target) {
        const old = cur.find(x => x.start === t.start);
        if (!old || old.days !== t.days) await db.periods.put({ ...t, updatedAt: now });
      }
    };
    await apply(after);
    say(msg, () => apply(before));
  }, [say]);
  const setSymptoms = useCallback(async (list: string[]) => { await db.symptoms.put({ date: today, list, updatedAt: Date.now() }); }, [today]);

  return {
    ready, today, monday, dayIdx, settings, eq, setSetting, w, beforeStart, finishedPlan, ws, weekWorkouts: byDate, doneDays, pending,
    todaySessions, workout, stored, loads, nextReps, weights: weights || [],
    tab, setTab, sheet, setSheet, swapTarget, setSwapTarget, cur, setCur, toast, setToast, say, restEnd, setRestEnd, crun, setCrun,
    saveWorkout, saveWeek, saveLoad, replan, setMode, startRoutine, saveWeight,
    yesterday, meals, yMeals: yFood?.meals || {}, eaten, goals, kg, kcal, age, burnCtx, burn, water7: water7 || [], waterToday, waterMl, favs: favs || [], myFoods: myFoods || [], allFoods,
    addFood, removeFood, setMealDone, addWater, removeWater, mealId, setMealId, foodPick, setFoodPick,
    periods, cycle, editPeriods, measures: measures || [], symptoms: symptoms || [], setSymptoms,
    routines: (routines || []).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  };
}

export type Store = ReturnType<typeof useStoreValue>;
const Ctx = createContext<Store | null>(null);
export function StoreProvider({ children }: { children: ReactNode }) {
  const v = useStoreValue();
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('StoreProvider ausente');
  return v;
}
