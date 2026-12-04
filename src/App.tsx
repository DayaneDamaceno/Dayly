import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useStore, type Tab } from './store';
import Hoje from './screens/Hoje';
import Treino from './screens/Treino';
import Cardio, { useCardioTicker } from './screens/Cardio';
import Comida, { FoodSheet, MyFoodSheet, WaterSheet } from './screens/Comida';
import Progresso, { CycleSheet } from './screens/Progresso';
import { useReminderSync } from './screens/Lembretes';
import { CfgSheet, DaySheet, LibSheet } from './screens/Sheets';
import { chime, ensureAudio } from './device';
import { ICardio, IComida, IHome, IProg, ITreino } from './ui/Icons';

const TABS: [Tab, string, (p: { size?: number }) => ReactNode][] = [
  ['hoje', 'Hoje', IHome], ['treino', 'Treino', ITreino], ['cardio', 'Cardio', ICardio], ['comida', 'Comida', IComida], ['prog', 'Progresso', IProg]
];

export default function App() {
  const st = useStore();
  const mainRef = useRef<HTMLDivElement>(null);
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();
  const cardioLive = useCardioTicker();
  useReminderSync();

  // toque na notificação: abre a parte certa do app
  useEffect(() => {
    const open = (a: string | null) => {
      if (!a) return;
      if (a === 'agua') { st.setTab('hoje'); st.setSheet('water'); }
      else if (a === 'ciclo') st.setSheet('cycle');
      else if (a === 'treino' || a === 'prog' || a === 'hoje' || a === 'cardio') { st.setTab(a); st.setSheet(null); }
    };
    const q = new URLSearchParams(location.search).get('abrir');
    if (q) { open(q); history.replaceState(null, '', '/'); }
    const onMsg = (e: MessageEvent) => open((e.data as { abrir?: string })?.abrir || null);
    navigator.serviceWorker?.addEventListener('message', onMsg);
    return () => navigator.serviceWorker?.removeEventListener('message', onMsg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // descanso: conta pelo relógio e bipa no fim
  const [now, setNow] = useState(Date.now());
  const beeped = useRef<number | null>(null);
  useEffect(() => {
    if (!st.restEnd) return;
    const id = setInterval(() => {
      const t = Date.now(); setNow(t);
      if (st.restEnd && t >= st.restEnd && beeped.current !== st.restEnd) {
        beeped.current = st.restEnd;
        if (st.settings.sound && document.visibilityState === 'visible' && t - st.restEnd < 3000) chime('rest');
        st.setRestEnd(null);
      }
    }, 250);
    return () => clearInterval(id);
  }, [st.restEnd, st.settings.sound, st]);

  useEffect(() => { mainRef.current?.scrollTo(0, 0); }, [st.tab, st.cur]);

  if (!st.ready) return <div className="app" />;

  const restLeft = st.restEnd ? Math.max(0, Math.ceil((st.restEnd - now) / 1000)) : 0;
  const fmt = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  return (
    <div className="app" onPointerDown={ensureAudio}>
      <main className="main" ref={mainRef}>
        {st.tab === 'hoje' && <Hoje />}
        {st.tab === 'treino' && <Treino />}
        {st.tab === 'cardio' && <Cardio />}
        {st.tab === 'comida' && <Comida />}
        {st.tab === 'prog' && <Progresso />}
      </main>

      <div className="floating">
        {needRefresh && (
          <div className="toast" role="status">
            <span style={{ flex: 1 }}>Nova versão disponível.</span>
            <button onClick={() => updateServiceWorker(true)}>Atualizar</button>
          </div>
        )}
        {restLeft > 0 && (
          <div className="rest" role="timer">
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.06em', color: '#DCE6FF' }}>DESCANSO</div>
              <div className="h" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1 }}>{fmt(restLeft)}</div>
              <div className="tiny" style={{ color: '#DCE6FF' }}>{st.settings.sound ? 'Bipa quando acabar.' : 'Som desligado nos Ajustes.'}</div>
            </div>
            <button className="chip" style={{ background: '#fff', color: 'var(--blue-d)', padding: '0 12px' }} onClick={() => st.setRestEnd((st.restEnd || Date.now()) + 15000)}>+15 s</button>
            <button className="chip" style={{ background: 'var(--blue-d)', color: '#fff', padding: '0 12px' }} onClick={() => st.setRestEnd(null)}>Pular</button>
          </div>
        )}
        {cardioLive && st.tab !== 'cardio' && (
          <button className="rest" style={{ border: 0, font: 'inherit', textAlign: 'left', cursor: 'pointer' }} onClick={() => { st.setTab('cardio'); st.setSheet(null); }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.06em', color: '#DCE6FF' }}>CARDIO · {cardioLive.title.toUpperCase()}</div>
              <div className="h" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1 }}>{fmt(cardioLive.left)}</div>
            </div>
            <span className="chip" style={{ background: '#fff', color: 'var(--blue-d)', display: 'flex', alignItems: 'center' }}>Abrir</span>
          </button>
        )}
        {st.toast && (
          <div className="toast" role="status" key={st.toast.id}>
            <span style={{ flex: 1, lineHeight: 1.35 }}>{st.toast.msg}</span>
            {st.toast.undo && <button onClick={() => { const u = st.toast!.undo!; st.setToast(null); void u(); }}>Desfazer</button>}
          </div>
        )}
      </div>

      <nav className="tabbar" aria-label="Seções">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} className={'tab' + (st.tab === id ? ' on' : '')} aria-current={st.tab === id ? 'page' : undefined} onClick={() => { st.setTab(id); st.setSheet(null); }}>
            <Icon size={24} />{label}
          </button>
        ))}
      </nav>

      {st.sheet === 'day' && <DaySheet />}
      {st.sheet === 'lib' && <LibSheet swap={false} />}
      {st.sheet === 'swap' && <LibSheet swap />}
      {st.sheet === 'cfg' && <CfgSheet />}
      {st.sheet === 'food' && <FoodSheet />}
      {st.sheet === 'myfood' && <MyFoodSheet />}
      {st.sheet === 'water' && <WaterSheet />}
      {st.sheet === 'cycle' && <CycleSheet />}
    </div>
  );
}
