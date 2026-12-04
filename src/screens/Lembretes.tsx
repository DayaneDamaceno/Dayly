import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import { useSync } from '../sync';
import { addDays, dow, mondayOf, parse } from '../domain/dates';
import { defaultWeek } from '../domain/schedule';
import { hasProgress } from '../domain/workout';
import { planReminders, type RemindPrefs, type Reminder } from '../domain/reminders';
import { currentSub, disablePush, enablePush, pushSupported, syncReminders, testPush } from '../push';
import { isStandalone, logError } from '../device';
import { Switch } from './Sheets';

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const when = (ms: number) => { const d = new Date(ms); return WD[d.getDay()] + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

/** Lista dos lembretes a partir do estado atual. */
function usePlan(): Reminder[] {
  const st = useStore();
  const last = st.waterToday?.log[st.waterToday.log.length - 1];
  const lastAt = last ? (() => { const d = parse(st.today); const [h, m] = last.t.split(':').map(Number); d.setHours(h, m); return d.getTime(); })() : null;
  // muda só quando algo relevante muda (não a cada segundo)
  return useMemo(() => {
    const sessions = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(st.today, i);
      const ws = mondayOf(d) === st.monday ? st.ws : defaultWeek();
      return ws.days[dow(d)];
    });
    return planReminders({
      now: Date.now(), today: st.today, prefs: st.settings.remind, planStart: st.settings.planStart, weighDay: st.settings.weighDay,
      sessions, startedToday: hasProgress(st.workout), weighedToday: st.weights.some(w => w.date === st.today),
      waterLastAt: lastAt, waterMl: st.waterMl, waterGoal: st.goals.water, cycle: st.cycle
    });
  }, [st.today, st.monday, st.ws, st.settings.remind, st.settings.planStart, st.settings.weighDay, st.workout, st.weights, lastAt, st.waterMl, st.goals.water, st.cycle]);
}

/** Fica no App: manda a lista ao servidor quando ela muda (com o backup ligado e lembretes ativos). */
export function useReminderSync() {
  const plan = usePlan();
  const sync = useSync();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const f = () => document.visibilityState === 'visible' && setTick(t => t + 1);
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  useEffect(() => {
    if (!sync.session || !navigator.onLine) return;
    const id = setTimeout(() => { syncReminders(plan).catch(logError); }, 3000);
    return () => clearTimeout(id);
  }, [plan, sync.session, tick]);
}

export default function Lembretes() {
  const st = useStore();
  const sync = useSync();
  const plan = usePlan();
  const [on, setOn] = useState(() => !!localStorage.getItem('push-on'));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const p = st.settings.remind;
  useEffect(() => { void currentSub().then(s => { if (!s && on) { localStorage.removeItem('push-on'); setOn(false); } }); }, [on]);

  if (!sync.session) return <div className="small muted">Entre no backup (acima) para ligar os lembretes: é a sua conta que guarda os horários.</div>;
  if (!isStandalone() || !pushSupported()) return <div className="small muted">{isStandalone() ? 'Este iPhone não aceita notificações de app da web: precisa do iOS 16.4 ou mais novo.' : 'As notificações só funcionam com o app instalado na Tela de Início (Compartilhar → Adicionar à Tela de Início). Abra por lá e volte aqui.'}</div>;

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); if (ok) setMsg(ok); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  if (!on) return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="small">Treino no seu horário, água a cada 2 h (só se não bebeu), dia de pesar e aviso do ciclo. Nada antes das 7h nem depois das 21h.</div>
      <button className="btn dark" disabled={busy} onClick={() => run(async () => { await enablePush(); setOn(true); localStorage.removeItem('push-last'); await syncReminders(plan); }, 'Lembretes ligados. Toque em "Enviar um teste" para conferir.')}>{busy ? 'Aguarde…' : 'Ativar lembretes'}</button>
      {msg && <div className="small" style={{ background: 'var(--bg)', borderRadius: 12, padding: '10px 12px' }}>{msg}</div>}
    </div>
  );

  const set = (patch: Partial<RemindPrefs>) => void st.setSetting('remind', { ...p, ...patch });
  const rows: [keyof RemindPrefs, string][] = [['train', 'Treino do dia'], ['water', 'Água (a cada 2 h, das 10h às 20h)'], ['weigh', 'Dia de pesar (7h30)'], ['cycle', 'Ciclo (2 dias antes e no dia)'], ['week', 'Resumo da semana (domingo, 8h)']];
  const next = plan[0];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {rows.map(([k, label]) => (
        <button key={k} className="row" role="switch" aria-checked={!!p[k]} onClick={() => set({ [k]: !p[k] })} style={{ background: 'none', border: 0, borderTop: '1px solid var(--line)', cursor: 'pointer', textAlign: 'left', font: 'inherit', color: 'inherit' }}>
          <span>{label}</span><Switch on={!!p[k]} />
        </button>
      ))}
      {p.train && (
        <label className="row">
          <span>Horário do lembrete de treino</span>
          <select className="field" style={{ width: 100, height: 40 }} value={p.trainHour} onChange={e => set({ trainHour: Number(e.target.value) })}>
            {Array.from({ length: 15 }, (_, i) => i + 6).map(h => <option key={h} value={h}>{h}:00</option>)}
          </select>
        </label>
      )}
      <div className="tiny muted" style={{ padding: '4px 0' }}>{next ? 'Próximo: ' + when(next.at) + ' · ' + next.title : 'Nenhum lembrete nos próximos dias.'}</div>
      <div className="grid2">
        <button className="ghost" disabled={busy} onClick={() => run(async () => { const r = await testPush(); if (!r.ok) throw new Error('O servidor do iPhone recusou (' + r.status + '). Desligue e ative de novo.'); }, 'Teste enviado: deve chegar em alguns segundos.')}>Enviar um teste</button>
        <button className="ghost outline" disabled={busy} onClick={() => run(async () => { await disablePush(); setOn(false); }, 'Lembretes desligados neste iPhone.')}>Desligar</button>
      </div>
      {msg && <div className="small" style={{ background: 'var(--bg)', borderRadius: 12, padding: '10px 12px', marginTop: 4 }}>{msg}</div>}
    </div>
  );
}
