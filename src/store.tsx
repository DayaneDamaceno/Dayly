import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, del, readSettings, setSetting, type Settings, type WeekRec } from './db';
import { addDays, dow, mondayOf, todayIso } from './domain/dates';
import { REPS, type SessionKey } from './domain/plan';
import { defaultWeek, findPending, planFinished, weekIndex, type WeekState } from './domain/schedule';
import type { CardioRun } from './domain/cardio';
import { buildEntries, hasProgress, type LoadRec, type Mode, type Workout } from './domain/workout';

export type Tab = 'hoje' | 'treino' | 'cardio' | 'comida' | 'prog';
export type Sheet = null | 'day' | 'lib' | 'swap' | 'cfg';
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
  const ready = kv !== undefined && weekWorkouts !== undefined && loadsArr !== undefined && weights !== undefined;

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

  // ---------- UI
  const [tab, setTab] = useState<Tab>('hoje');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [swapTarget, setSwapTarget] = useState<{ idx: number; name: string; g: string } | null>(null);
  const [cur, setCur] = useState(0);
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

  const saveWeight = useCallback(async (kg: number) => {
    await db.weights.put({ date: today, kg, updatedAt: Date.now() });
    say('Peso salvo: ' + String(kg).replace('.', ',') + ' kg', () => del('weights', today));
  }, [today, say]);

  return {
    ready, today, monday, dayIdx, settings, setSetting, w, beforeStart, finishedPlan, ws, weekWorkouts: byDate, doneDays, pending,
    todaySessions, workout, stored, loads, nextReps, weights: weights || [],
    tab, setTab, sheet, setSheet, swapTarget, setSwapTarget, cur, setCur, toast, setToast, say, restEnd, setRestEnd, crun, setCrun,
    saveWorkout, saveWeek, saveLoad, replan, setMode, saveWeight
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
