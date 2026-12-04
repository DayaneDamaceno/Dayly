import { useState } from 'react';
import { useStore } from '../store';
import { DIAS, DIAS_LONGO, addDays, longDate, shortDate } from '../domain/dates';
import { REPS, SNAME, SSHORT, etapa, isStrength } from '../domain/plan';
import { doToday, fitDay, fitLater, skip } from '../domain/schedule';
import { hasProgress } from '../domain/workout';
import { isStandalone } from '../device';
import { useSync } from '../sync';
import { ICal, IClose, IDrop, IGear, IPlay } from '../ui/Icons';
import { pillText } from '../domain/cycle';
import { Bar, WaterRow } from './Comida';
import { dayBalance, sessionsBurn, workoutBurn } from '../domain/burn';

const n = (v: number) => Math.abs(v).toLocaleString('pt-BR');

export default function Hoje() {
  const st = useStore();
  const { ws, dayIdx, pending, w, beforeStart, finishedPlan, settings, todaySessions, workout } = st;
  const [weightIn, setWeightIn] = useState('');
  const [hideInstall, setHideInstall] = useState(() => localStorage.getItem('hide-install') === '1');

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Bom dia.' : hour < 18 ? 'Boa tarde.' : 'Boa noite.';
  const weighedToday = st.weights.some(x => x.date === st.today);
  const showWeigh = pending === null && dayIdx === settings.weighDay && !weighedToday;
  const showInstall = !isStandalone() && !hideInstall;
  const sync = useSync();
  const [hideBackup, setHideBackup] = useState(() => localStorage.getItem('hide-backup') === '1');
  const showBackup = !showInstall && pending === null && !showWeigh && !sync.session && !hideBackup;

  const trainDays = ws.days.map((d, i) => (d.length ? i : -1)).filter(i => i >= 0);
  const goal = trainDays.length - ws.resolved.length;
  const doneN = trainDays.filter(i => st.doneDays.has(i)).length;

  const started = hasProgress(workout);
  const modeTitle = workout.mode === 'meu' ? workout.title || 'Meu treino' : workout.mode === 'leve' ? 'Treino leve' : workout.mode === 'livre' ? 'Treino livre' : null;
  const title = beforeStart ? 'O plano começa em ' + shortDate(settings.planStart)
    : modeTitle || (workout.sessions.length ? workout.sessions.map(k => SNAME[k]).join(' + ') : 'Hoje é folga');
  const desc = beforeStart ? 'Até lá, dá para fazer um treino livre ou leve.'
    : workout.mode === 'meu' ? 'Um treino seu · ' + workout.entries.length + (workout.entries.length === 1 ? ' exercício' : ' exercícios')
    : workout.mode === 'leve' ? 'Caminhada 20 min + mobilidade · ~30 min'
    : workout.mode === 'livre' ? 'Você escolhe na hora; o app sugere carga e repetições.'
    : workout.sessions.length ? 'Semana ' + (w + 1) + ' · séries de ' + REPS[w] + (workout.sessions.some(isStrength) && workout.sessions.length > 1 ? ' · ~1h15' : ' · ~50 min')
    : 'Descansar também é parte do plano. Se quiser se mexer, tem o treino leve.';
  const cta = workout.finished ? 'Ver resumo' : started ? 'Continuar treino' : 'Começar treino';

  let pend = null as null | { title: string; desc: string; opts: { label: string; sub: string; pick: () => void }[] };
  if (pending !== null) {
    const keys = ws.days[pending];
    const label = keys.map(k => SNAME[k]).join(' + ');
    const target = fitDay(ws, dayIdx);
    const opts: { label: string; sub: string; pick: () => void }[] = [];
    if (target !== null) {
      const after = fitLater(ws, pending, dayIdx)!;
      opts.push({ label: 'Encaixar ' + (DIAS_LONGO[target].endsWith('o') ? 'no ' : 'na ') + DIAS_LONGO[target], sub: DIAS[target] + ': ' + after.days[target].map(k => SSHORT[k]).join(' + '), pick: () => st.replan(after, 'Semana reorganizada') });
    }
    const todayStrength = todaySessions.filter(isStrength);
    if (keys.some(isStrength) && !started) {
      const after = doToday(ws, pending, dayIdx);
      const moved = todayStrength.length ? (target !== null ? 'O treino de hoje vai para ' + DIAS_LONGO[target] : 'O treino de hoje fica para a próxima') : 'Hoje vira dia de ' + keys.filter(isStrength).join('');
      opts.push({ label: 'Fazer ' + keys.filter(isStrength).join(' + ') + ' hoje', sub: moved, pick: () => st.replan(after, 'Hoje: treino ' + keys.filter(isStrength).join(' + ')) });
    }
    opts.push({ label: 'Pular esta semana', sub: 'A meta da semana vira ' + (goal - 1) + ' dias', pick: () => st.replan(skip(ws, pending), 'Pulado. Meta da semana ajustada') });
    pend = { title: label + ' ficou pendente', desc: 'Era ' + DIAS_LONGO[pending] + '. Sem culpa: escolha como encaixar.', opts };
  }

  const saveW = () => {
    const v = parseFloat(weightIn.replace(',', '.'));
    if (v > 30 && v < 250) { void st.saveWeight(v); setWeightIn(''); }
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', paddingTop: 8 }}>
        <div>
          <div className="lbl">{longDate(st.today)}</div>
          <h1 className="h" style={{ fontSize: 34, fontWeight: 800, marginTop: 4 }}>{greet}</h1>
          {st.cycle.has && (
            <button onClick={() => st.setSheet('cycle')} style={{ marginTop: 6, border: 0, background: '#FCE8EE', color: '#6E1F33', borderRadius: 999, height: 32, padding: '0 12px 0 8px', font: '600 12px Inter, sans-serif', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
              <IDrop size={14} fill="#E5728F" />{pillText(st.cycle)}
            </button>
          )}
        </div>
        <button onClick={() => st.setSheet('cfg')} aria-label="Ajustes" className="x" style={{ width: 48, height: 48, borderRadius: 24, background: '#fff' }}><IGear size={22} /></button>
      </div>

      {showInstall && (
        <div className="card" style={{ background: '#E6EDFD' }}>
          <div style={{ fontWeight: 700 }}>Instale o app no iPhone</div>
          <div className="small">No Safari, toque em <strong>Compartilhar</strong> e depois em <strong>Adicionar à Tela de Início</strong>. Assim ele abre em tela cheia, funciona sem internet e seus dados ficam guardados.</div>
          <button className="ghost white" onClick={() => { localStorage.setItem('hide-install', '1'); setHideInstall(true); }}>Entendi</button>
        </div>
      )}

      {showBackup && (
        <div className="card" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: '12px 14px' }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Ligue o backup na nuvem</div>
            <div className="tiny muted">Para não perder nada se trocar de celular.</div>
          </div>
          <button className="chip on" style={{ height: 40, fontSize: 13 }} onClick={() => st.setSheet('cfg')}>Ligar</button>
          <button className="x" aria-label="Agora não" onClick={() => { localStorage.setItem('hide-backup', '1'); setHideBackup(true); }}><IClose size={16} /></button>
        </div>
      )}

      {pend && (
        <div className="card" style={{ border: '2px solid #E8A33D', gap: 10 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: '#FFE9C7', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><ICal stroke="#8A4B00" /></div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{pend.title}</div>
              <div className="small muted">{pend.desc}</div>
            </div>
          </div>
          {pend.opts.map(o => (
            <button key={o.label} onClick={o.pick} style={{ border: 0, background: 'var(--bg)', borderRadius: 14, padding: '10px 14px', minHeight: 52, cursor: 'pointer', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontWeight: 700, fontSize: 14 }}>{o.label}</span>
              <span className="tiny muted">{o.sub}</span>
            </button>
          ))}
        </div>
      )}

      {showWeigh && (
        <div className="card" style={{ background: 'var(--dark)', color: '#fff' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>Hoje é dia de se pesar</div>
            <div className="small" style={{ color: '#C9CCC4', marginTop: 2 }}>Em jejum, depois do banheiro, mesma balança.</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <label htmlFor="peso" className="sr">Peso em kg</label>
            <input id="peso" type="text" inputMode="decimal" placeholder="65,0" value={weightIn} onChange={e => setWeightIn(e.target.value)} onKeyDown={e => e.key === 'Enter' && saveW()}
              style={{ flex: 1, height: 52, borderRadius: 14, border: 0, background: '#2A2D2E', color: '#fff', fontSize: 22, fontWeight: 700, padding: '0 16px', minWidth: 0 }} />
            <span style={{ fontWeight: 600, color: '#C9CCC4' }}>kg</span>
            <button className="btn lime" onClick={saveW}>Salvar</button>
          </div>
        </div>
      )}

      <div className="card" style={{ background: 'var(--lime)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="lbl" style={{ color: '#3A4416' }}>Treino de hoje</div>
          {!beforeStart && <div className="pill" style={{ background: 'rgba(255,255,255,.5)', color: '#3A4416' }}>{finishedPlan ? 'Plano concluído!' : 'Semana ' + (w + 1) + ' de 12'}</div>}
        </div>
        <div>
          <h2 className="h" style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.15 }}>{title}</h2>
          <div style={{ fontSize: 14, marginTop: 4, color: '#2E3512' }}>{desc}</div>
          {st.burn.plan > 0 && <div style={{ fontSize: 13, marginTop: 6, color: '#2E3512', fontWeight: 700 }}>
            {st.burn.done > 0 ? 'Gastou ≈ ' + st.burn.done + ' de ' + st.burn.plan + ' kcal previstas' : 'Gasto previsto: ≈ ' + st.burn.plan + ' kcal'}
          </div>}
        </div>
        {(workout.entries.length > 0 || workout.mode === 'livre') && (
          <button className="btn dark" onClick={() => st.setTab('treino')}><IPlay />{cta}</button>
        )}
        <button onClick={() => st.setSheet('day')} style={{ border: 0, background: 'rgba(255,255,255,.45)', borderRadius: 14, font: '600 14px Inter, sans-serif', color: '#2E3512', cursor: 'pointer', minHeight: 44 }}>
          {workout.sessions.length && !beforeStart ? 'Hoje não rola esse treino? Ver opções' : 'Fazer um treino leve ou livre'}
        </button>
      </div>

      <div className="card" style={{ gap: 10 }}>
        <button onClick={() => st.setTab('comida')} style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8, font: 'inherit', color: 'inherit' }}>
          <Balance />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, width: '100%', borderTop: '1px solid var(--line)', paddingTop: 10 }}>
            <span style={{ fontWeight: 600 }}>Proteína</span>
            <span><strong>{st.eaten.p} g</strong> <span className="muted">/ {st.goals.p} g</span></span>
          </div>
          <div style={{ width: '100%' }}><Bar v={st.eaten.p} max={st.goals.p} /></div>
        </button>
        <div style={{ borderTop: '1px solid var(--line)', paddingTop: 4 }}><WaterRow /></div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div className="lbl">Sua semana</div>
          <div className="small muted"><strong style={{ color: 'var(--ink)' }}>{doneN} de {goal}</strong> dias de treino</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 5 }}>
          {DIAS.map((d, i) => {
            const ss = ws.days[i], isToday = i === dayIdx, off = !ss.length;
            const done = st.doneDays.has(i);
            const missed = i < dayIdx && ss.length > 0 && !done;
            const skipped = ws.resolved.includes(i);
            return (
              <div key={d} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, padding: '8px 0', borderRadius: 14, minHeight: 76,
                background: isToday ? 'var(--dark)' : off ? 'transparent' : 'var(--bg)', color: isToday ? '#fff' : off ? '#6A6F69' : 'var(--ink)',
                outline: off && !done ? '1px dashed #C9CCC4' : missed && !skipped ? '2px solid #E8A33D' : 'none', outlineOffset: -2 }}>
                <div style={{ fontSize: 12, fontWeight: 700 }}>{d[0]}</div>
                <div style={{ width: 8, height: 8, borderRadius: 4, background: done ? 'var(--blue)' : missed && !skipped ? '#E8A33D' : isToday ? 'var(--lime)' : '#C9CCC4' }} />
                <div style={{ fontSize: 10, fontWeight: 600, textAlign: 'center', lineHeight: 1.2 }}>{skipped ? 'pulado' : off ? 'livre' : ss.map(k => SSHORT[k]).join('+')}</div>
              </div>
            );
          })}
        </div>
        {!beforeStart && <div className="tiny muted">Etapa {etapa(w)} · semana de {shortDate(st.monday)} a {shortDate(addDays(st.monday, 6))}</div>}
        <WeekList />
      </div>
    </>
  );
}

/** Meta − comeu + treino = saldo. O treino aparece como bônus do resultado, não como "pode comer mais". */
function Balance() {
  const st = useStore();
  const goal = st.goals.kcal, eaten = st.eaten.kcal, burned = st.burn.done;
  const { balance, over, state } = dayBalance(goal, eaten, burned);
  const pos = balance >= 0;
  const scale = Math.max(goal + burned, eaten, 1);
  const pct = (v: number) => (100 * v) / scale + '%';
  const msg = eaten === 0 ? 'Nada registrado ainda hoje.'
    : state === 'ok' ? (burned > 0 ? 'Dentro da meta, e o treino aumentou o seu saldo.' : 'Dentro da meta. Ainda cabem ' + n(goal - eaten) + ' kcal.')
    : state === 'covered' ? 'Passou ' + n(over) + ' kcal da meta, mas o treino cobriu. Saldo positivo.'
    : 'Passou ' + n(-balance) + ' kcal, mesmo contando o treino. Sem culpa: um dia não define nada.';
  // grade de 2 linhas: rótulos em cima, números embaixo; os sinais ficam na linha dos números, centralizados com eles
  const lab = (t: string, col: number, color?: string) => <span className="tiny" style={{ gridColumn: col, gridRow: 1, fontWeight: 600, color: color || '#6A6F69', zIndex: 1, padding: col === 7 ? '0 10px' : 0 }}>{t}</span>;
  const val = (t: string, col: number, color?: string) => <span style={{ gridColumn: col, gridRow: 2, fontWeight: 800, fontSize: 17, lineHeight: '22px', color, whiteSpace: 'nowrap', zIndex: 1, padding: col === 7 ? '0 10px' : 0 }}>{t}</span>;
  const op = (t: string, col: number) => <span className="muted" style={{ gridColumn: col, gridRow: 2, fontWeight: 700, fontSize: 17, lineHeight: '22px', textAlign: 'center' }} aria-hidden="true">{t}</span>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
      <div className="lbl">Calorias de hoje</div>
      <div role="group" aria-label={'Meta ' + n(goal) + ' menos comeu ' + n(eaten) + ' mais treino ' + n(burned) + ' igual a saldo ' + (pos ? '' : 'negativo ') + n(balance)}
        style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto 1fr auto 1fr auto', gridTemplateRows: 'auto auto', alignItems: 'center', columnGap: 4, rowGap: 2 }}>
        <div style={{ gridColumn: 7, gridRow: '1 / 3', alignSelf: 'stretch', margin: '-5px 0', background: pos ? 'var(--dark)' : '#FFE9C7', borderRadius: 12 }} />
        {lab('Meta', 1)}{val(n(goal), 1)}
        {op('−', 2)}
        {lab('Comeu', 3)}{val(n(eaten), 3)}
        {op('+', 4)}
        {lab('Treino', 5)}{val(n(burned), 5, burned ? 'var(--blue-d)' : undefined)}
        {op('=', 6)}
        {lab('Saldo', 7, pos ? '#C9CCC4' : '#8A4B00')}{val((pos ? '+' : '−') + n(balance), 7, pos ? 'var(--lime)' : '#8A4B00')}
      </div>
      <div style={{ position: 'relative', height: 10, borderRadius: 5, background: 'var(--line)', overflow: 'hidden' }} aria-hidden="true">
        <div style={{ position: 'absolute', left: pct(goal), width: pct(burned), top: 0, bottom: 0, background: '#D4F36B' }} />
        <div style={{ position: 'absolute', left: 0, width: pct(Math.min(eaten, scale)), top: 0, bottom: 0, borderRadius: 5, background: state === 'over' ? '#E8A33D' : 'var(--blue)', opacity: 0.9 }} />
        <div style={{ position: 'absolute', left: pct(goal), top: 0, bottom: 0, width: 2, background: 'var(--ink)' }} />
      </div>
      <div className="tiny muted">{msg}</div>
    </div>
  );
}

/** "Ver a semana": cada dia com o treino e o gasto (previsto ou feito). */
function WeekList() {
  const st = useStore();
  const [open, setOpen] = useState(() => localStorage.getItem('week-open') === '1');
  const toggle = () => { localStorage.setItem('week-open', open ? '0' : '1'); setOpen(!open); };
  if (st.beforeStart) return null;
  const rows = DIAS_LONGO.map((d, i) => {
    const date = addDays(st.monday, i), ss = st.ws.days[i], wo = st.weekWorkouts.get(date);
    const started = hasProgress(wo);
    const ctx = { ...st.burnCtx, w: wo ? wo.week : st.w };
    const b = started && wo ? workoutBurn(wo.entries, ctx) : null;
    const plan = b ? b.plan : sessionsBurn(ss, 'plano', ctx);
    const skipped = st.ws.resolved.includes(i);
    const name = wo && wo.mode !== 'plano' ? (wo.mode === 'meu' ? wo.title || 'Meu treino' : wo.mode === 'leve' ? 'Treino leve' : 'Treino livre') : ss.length ? ss.map(k => SNAME[k]).join(' + ') : 'Folga';
    const status = b ? 'feito · ' + b.done + ' kcal' : skipped ? 'pulado' : !ss.length ? '' : i < st.dayIdx ? 'pendente · ≈ ' + plan + ' kcal' : '≈ ' + plan + ' kcal';
    return { d, i, name, status, done: !!b, today: i === st.dayIdx, plan: ss.length && !skipped ? plan : 0, got: b ? b.done : 0, pend: !b && !skipped && ss.length > 0 && i < st.dayIdx };
  });
  const tPlan = rows.reduce((a, r) => a + r.plan, 0), tGot = rows.reduce((a, r) => a + r.got, 0);
  return (
    <>
      <button onClick={toggle} aria-expanded={open} style={{ border: 0, background: 'var(--bg)', borderRadius: 12, minHeight: 44, font: '600 13px Inter, sans-serif', color: 'var(--ink)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        {open ? 'Esconder os treinos da semana' : 'Ver os treinos da semana'}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: open ? 'rotate(180deg)' : 'none' }}><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && <div>
        {rows.map(r => (
          <div key={r.d} className="row" style={{ gap: 10, alignItems: 'center', background: r.today ? '#F4FBDD' : undefined, margin: r.today ? '0 -8px' : 0, padding: r.today ? '10px 8px' : undefined, borderRadius: r.today ? 10 : 0 }}>
            <span style={{ width: 34, fontWeight: 700, fontSize: 13, flex: 'none' }}>{r.d.slice(0, 3)}</span>
            <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: r.today ? 700 : 500, color: r.name === 'Folga' ? '#6A6F69' : undefined }}>{r.name}{r.today ? ' · hoje' : ''}</span>
            <span className="tiny" style={{ flex: 'none', fontWeight: 600, color: r.done ? 'var(--blue-d)' : r.pend ? '#8A4B00' : '#565B55' }}>{r.done ? '✓ ' : ''}{r.status}</span>
          </div>
        ))}
        <div className="tiny muted" style={{ paddingTop: 8 }}>Semana: ≈ {n(tPlan)} kcal previstas nos treinos{tGot ? ' · ' + n(tGot) + ' já gastas' : ''}. Estimativa pelo tempo e intensidade de cada parte, com o seu peso.</div>
      </div>}
    </>
  );
}
