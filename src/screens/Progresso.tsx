import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useStore } from '../store';
import { db } from '../db';
import { addDays, diffDays, dow, iso, mondayOf, parse, shortDate, type Iso } from '../domain/dates';
import { calendarMarks, retentionDay, type Mark } from '../domain/cycle';
import { LEVEL_COLORS, dayLevel, kcalFromLean, trend, weekSummary } from '../domain/progress';
import { hasProgress } from '../domain/workout';
import { defaultWeek } from '../domain/schedule';
import { SheetFrame } from './Sheets';
import { IArrow } from '../ui/Icons';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const dd = (s: Iso) => { const d = parse(s); return d.getDate() + ' ' + MES[d.getMonth()]; };
const wdd = (s: Iso) => WD[parse(s).getDay()] + ', ' + dd(s);
const f1 = (v: number) => v.toFixed(1).replace('.', ',');
const pl = (n: number, s: string, p: string) => n + ' ' + (n === 1 ? s : p);
const PINK = '#E5728F';

/** Dias do mês (offset = 0 mês atual, −1 anterior…) em grade de segunda a domingo. */
function monthGrid(today: Iso, offset: number) {
  const t = parse(today);
  const first = new Date(t.getFullYear(), t.getMonth() + offset, 1);
  const n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const days = Array.from({ length: n }, (_, i) => iso(new Date(first.getFullYear(), first.getMonth(), i + 1)));
  return { name: MESES[first.getMonth()] + ' ' + first.getFullYear(), lead, days, from: days[0], to: days[n - 1] };
}

function MonthNav({ name, sub, onPrev, onNext, canNext }: { name: string; sub?: string; onPrev: () => void; onNext: () => void; canNext: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <button className="x" onClick={onPrev} aria-label="Mês anterior"><span style={{ transform: 'rotate(180deg)', display: 'flex' }}><IArrow size={16} /></span></button>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontWeight: 700, fontSize: 16 }}>{name}</div>
        {sub && <div className="tiny muted">{sub}</div>}
      </div>
      <button className="x" onClick={onNext} aria-label="Próximo mês" disabled={!canNext} style={{ opacity: canNext ? 1 : 0.3 }}><IArrow size={16} /></button>
    </div>
  );
}
const DOW_H = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

export default function Progresso() {
  const st = useStore();
  const { today } = st;
  const [mOff, setMOff] = useState(0);
  const g = monthGrid(today, mOff);

  // ---------- constância
  const monthW = useLiveQuery(() => db.workouts.where('date').between(g.from, g.to, true, true).toArray(), [g.from, g.to]);
  const monthWeeks = useLiveQuery(() => db.weeks.where('monday').between(mondayOf(g.from), g.to, true, true).toArray(), [g.from, g.to]);
  const byDate = new Map((monthW || []).map(w => [w.date, w]));
  let active = 0, missed = 0;
  const cells = g.days.map(d => {
    const lv = dayLevel(byDate.get(d));
    const fut = d > today;
    const wk = (monthWeeks || []).find(x => x.monday === mondayOf(d)) || null;
    const planned = d >= st.settings.planStart ? (wk || defaultWeek()).days[dow(d)].length > 0 : false;
    let bg = '#fff', border = '1px solid #C9CCC4', fg = 'var(--ink)';
    if (fut) { bg = 'transparent'; border = '1px solid var(--line)'; fg = '#A9ADA6'; }
    else if (lv > 0) { bg = LEVEL_COLORS[lv]; border = '0'; fg = lv >= 3 ? '#fff' : 'var(--ink)'; active++; }
    else if (!planned) { bg = 'var(--bg)'; border = '1px dashed #A9ADA6'; fg = '#6A6F69'; }
    else if (d < today) missed++;
    if (d === today) border = '2px solid var(--ink)';
    return { d, bg, border, fg };
  });

  // ---------- semana passada
  const lm = addDays(st.monday, -7), le = addDays(st.monday, -1);
  const last = useLiveQuery(async () => {
    const [ws, wo, fo, wa] = await Promise.all([
      db.weeks.get(lm), db.workouts.where('date').between(lm, le, true, true).toArray(),
      db.food.where('date').between(lm, le, true, true).toArray(), db.water.where('date').between(lm, le, true, true).toArray()
    ]);
    return { ws, wo, fo, wa };
  }, [lm, le]);
  let summary = null as null | ReturnType<typeof weekSummary>;
  if (last && le >= st.settings.planStart) {
    const ws = last.ws || defaultWeek();
    const trainDays = ws.days.map((d, i) => (d.length ? i : -1)).filter(i => i >= 0);
    summary = weekSummary({
      trainDone: new Set(last.wo.filter(hasProgress).map(w => w.date)).size,
      trainGoal: trainDays.length - ws.resolved.length,
      food: last.fo.map(f => ({ date: f.date, items: Object.values(f.meals).flatMap(m => m?.items || []) })),
      water: last.wa.map(w => ({ date: w.date, ml: w.log.reduce((a, b) => a + b.ml, 0) })),
      weights: st.weights.filter(w => w.date <= le), pGoal: st.goals.p, wGoal: st.goals.water, kcalGoal: st.goals.kcal
    });
  }

  return (
    <>
      <div style={{ paddingTop: 8 }}>
        <div className="lbl">Progresso</div>
        <h1 className="h" style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>Constância &gt; perfeição.</h1>
      </div>

      <div className="card">
        <div className="lbl">Constância</div>
        <MonthNav name={g.name} sub={pl(active, 'dia ativo', 'dias ativos') + ' · ' + pl(missed, 'falta', 'faltas') + ' em dia de treino'} onPrev={() => setMOff(mOff - 1)} onNext={() => setMOff(mOff + 1)} canNext={mOff < 0} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 5 }}>
          {DOW_H.map((d, i) => <div key={i} className="muted" style={{ fontSize: 11, fontWeight: 700, textAlign: 'center' }}>{d}</div>)}
          {Array.from({ length: g.lead }, (_, i) => <div key={'b' + i} />)}
          {cells.map(c => <div key={c.d} style={{ aspectRatio: '1', borderRadius: 9, background: c.bg, border: c.border, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 600, color: c.fg }}>{parse(c.d).getDate()}</div>)}
        </div>
        <div className="muted" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, flexWrap: 'wrap', gap: 8 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>menos{LEVEL_COLORS.map((c, i) => <span key={c} style={{ width: 12, height: 12, borderRadius: 3, background: c, border: i ? 0 : '1px solid #C9CCC4' }} />)}mais</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 12, height: 12, borderRadius: 3, border: '1px dashed #A9ADA6', background: 'var(--bg)' }} />folga planejada</span>
        </div>
      </div>

      {summary && (
        <div className="card" style={{ gap: 10 }}>
          <div className="lbl">Semana passada</div>
          <div className="small muted">{dd(lm)} – {dd(le)}</div>
          <div>{summary.rows.map(([k, v]) => <div key={k} className="row"><span>{k}</span><strong>{v}</strong></div>)}</div>
          <div className="small" style={{ background: '#E9F8C2', borderRadius: 14, padding: '12px 14px', color: '#2E3512' }}><strong>Um ajuste para esta semana:</strong> {summary.tip}</div>
        </div>
      )}

      <CycleCard />
      <WeightCard />
      <MeasureCard kind="fita" />
      <MeasureCard kind="bio" />
    </>
  );
}

// ================= ciclo =================

function CycleCard() {
  const st = useStore();
  const c = st.cycle;
  if (!c.has) return (
    <div className="card" style={{ gap: 10 }}>
      <div className="lbl">Ciclo</div>
      <div className="small" style={{ fontSize: 14 }}>Registre quando a menstruação começar e o app aprende o seu ritmo: prevê a próxima, avisa antes e explica as oscilações de peso.</div>
      <button className="btn" style={{ background: '#FCE8EE', color: '#4A1424' }} onClick={() => st.setSheet('cycle')}>Abrir o calendário do ciclo</button>
    </div>
  );
  const len = c.len, cur = Math.min(c.day, len), flow = c.last?.days || c.perLen;
  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
        <div>
          <div className="lbl">Ciclo</div>
          <div className="h" style={{ fontSize: 22, fontWeight: 800, marginTop: 2 }}>Dia {c.day} de ~{len}</div>
          <div className="small muted">{c.phase} · próxima prevista: {wdd(c.next)}</div>
        </div>
        <button className="chip" style={{ height: 40, fontSize: 13, background: '#FCE8EE', color: '#4A1424' }} onClick={() => st.setSheet('cycle')}>Calendário</button>
      </div>
      <div style={{ display: 'flex', gap: 2, alignItems: 'center', height: 24 }} aria-hidden="true">
        {Array.from({ length: len }, (_, i) => <div key={i} style={{ flex: 1, height: i + 1 === cur ? 22 : 14, borderRadius: 3, background: i + 1 === cur ? 'var(--ink)' : i < flow ? '#F2B8C6' : i === len - 15 ? '#C9B8F2' : '#ECEEE7' }} />)}
      </div>
      <div className="small">Do fim da fase lútea até o 2º dia da menstruação, a balança pode subir 0,5–2 kg só de retenção de líquido. Não é gordura: o gráfico de peso marca esses dias em rosa.</div>
    </div>
  );
}

const MARK_ST: Record<Mark, [string, string, string]> = {
  start: [PINK, '#fff', '0'], per: [PINK, '#fff', '0'], pred: ['#FCE8EE', '#8A2846', '1.5px dashed ' + PINK], ovu: ['#C9B8F2', '#2E1A66', '0'], fert: ['#EEE8FC', '#2E1A66', '0']
};
const SYMS = ['Cólica', 'Inchaço', 'Cansaço', 'Dor de cabeça', 'Sensível', 'Tudo bem'];

export function CycleSheet() {
  const st = useStore();
  const c = st.cycle, { today } = st;
  const [mOff, setMOff] = useState(0);
  const g = monthGrid(today, mOff);
  const marks = calendarMarks(st.periods, c, today);
  const sorted = st.periods.slice().sort((a, b) => b.start.localeCompare(a.start));

  const headline = !c.has ? 'Ainda sem registro' : c.inPeriod ? 'Dia ' + c.day + ' de menstruação' : c.late ? 'Atrasada ' + pl(c.late, 'dia', 'dias') : c.daysTo === 0 ? 'Prevista para hoje' : 'Em ' + pl(c.daysTo, 'dia', 'dias') + ' · ' + wdd(c.next);
  const sub = !c.has ? 'Toque em "Começou hoje" ou no dia do calendário em que começou.'
    : c.inPeriod ? 'Duração média: ' + c.perLen + ' dias.' + (c.ongoing ? ' Toque em "Terminou hoje" quando acabar.' : '')
    : c.late ? 'Atrasos de alguns dias são comuns. Se passar de uma semana, vale conversar com sua ginecologista.'
    : 'Pode vir entre ' + dd(addDays(c.next, -c.win)) + ' e ' + dd(addDays(c.next, c.win)) + '.';

  const pick = (d: Iso) => {
    if (d > today) { st.say('Dias futuros são só previsão. Marque quando acontecer.'); return; }
    const ex = st.periods.find(p => p.start === d);
    if (ex) { void st.editPeriods(ps => ps.filter(p => p.start !== d), 'Registro de ' + dd(d) + ' apagado'); return; }
    if (marks[d] === 'per') { st.say('Esse dia já faz parte de uma menstruação registrada.'); return; }
    const done = diffDays(d, today) + 1 >= c.perLen;
    void st.editPeriods(ps => ps.concat([{ start: d, days: done ? c.perLen : null, updatedAt: 0 }]), 'Menstruação marcada a partir de ' + dd(d) + '. Previsão recalculada.');
  };
  const sym = st.symptoms;
  const toggle = (s: string) => void st.setSymptoms(sym.includes(s) ? sym.filter(x => x !== s) : s === 'Tudo bem' ? ['Tudo bem'] : sym.filter(x => x !== 'Tudo bem').concat([s]));
  const range = c.lens.length ? Math.min(...c.lens) + ' a ' + Math.max(...c.lens) : '';

  return (
    <SheetFrame title="Ciclo" sub="Registre e o app aprende o seu ritmo">
      <div style={{ background: '#FCE8EE', borderRadius: 18, padding: 14, display: 'flex', flexDirection: 'column', gap: 4, flex: 'none' }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#8A2846' }}>{c.inPeriod ? 'MENSTRUAÇÃO' : 'PRÓXIMA MENSTRUAÇÃO'}</div>
        <div className="h" style={{ fontSize: 24, fontWeight: 800, color: '#4A1424' }}>{headline}</div>
        <div className="small" style={{ color: '#6E1F33' }}>{sub}</div>
      </div>
      {!c.inPeriod && <button className="btn" style={{ background: PINK, color: '#fff', flex: 'none' }} onClick={() => st.editPeriods(ps => ps.concat([{ start: today, days: null, updatedAt: 0 }]), 'Anotado: começou hoje. Previsão recalculada.')}>Menstruação começou hoje</button>}
      {c.ongoing && <button className="btn dark" style={{ flex: 'none' }} onClick={() => st.editPeriods(ps => ps.map(p => (p.start === c.last!.start ? { ...p, days: c.day } : p)), 'Anotado: durou ' + pl(c.day, 'dia', 'dias'))}>Terminou hoje</button>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 'none' }}>
        <MonthNav name={g.name} onPrev={() => setMOff(mOff - 1)} onNext={() => setMOff(mOff + 1)} canNext={mOff < 3} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
          {DOW_H.map((d, i) => <div key={i} className="muted" style={{ fontSize: 11, fontWeight: 700, textAlign: 'center' }}>{d}</div>)}
          {Array.from({ length: g.lead }, (_, i) => <div key={'b' + i} />)}
          {g.days.map(d => {
            const mk = marks[d];
            const [bg, fg, border] = mk ? MARK_ST[mk] : ['var(--bg)', d > today ? '#A9ADA6' : 'var(--ink)', '0'];
            return <button key={d} onClick={() => pick(d)} aria-label={dd(d) + (mk === 'start' || mk === 'per' ? ', menstruação registrada' : mk === 'pred' ? ', prevista' : '')}
              style={{ height: 42, borderRadius: 21, border, background: bg, color: fg, font: '600 13px Inter, sans-serif', cursor: 'pointer', padding: 0, outline: d === today ? '2px solid var(--ink)' : 'none', outlineOffset: 1 }}>{parse(d).getDate()}</button>;
          })}
        </div>
        <div className="muted" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 11 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 5, background: PINK }} />registrada</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 5, background: '#FCE8EE', border: '1px dashed ' + PINK }} />prevista</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 5, background: '#C9B8F2' }} />ovulação estimada</span>
        </div>
        <div className="tiny muted">Esqueceu de marcar? Toque no dia em que começou. Toque de novo para apagar.</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 'none' }}>
        <div className="lbl">Como você está hoje?</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {SYMS.map(s => { const on = sym.includes(s); return <button key={s} aria-pressed={on} onClick={() => toggle(s)} style={{ height: 40, borderRadius: 999, padding: '0 14px', font: '600 13px Inter, sans-serif', cursor: 'pointer', background: on ? 'var(--dark)' : '#fff', color: on ? '#fff' : 'var(--ink)', border: '1px solid ' + (on ? 'var(--dark)' : '#D8DBD2') }}>{s}</button>; })}
        </div>
        {sym.includes('Cólica') && st.workout.mode !== 'leve' && !st.workout.finished && (
          <div style={{ background: 'var(--bg)', borderRadius: 14, padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="small" style={{ flex: 1 }}>Com cólica, caminhada leve e mobilidade costumam aliviar. Quer trocar o treino de hoje?</div>
            <button className="chip on" style={{ height: 40, fontSize: 13 }} onClick={async () => { await st.setMode('leve'); st.setSheet(null); st.setTab('treino'); }}>Treino leve</button>
          </div>
        )}
      </div>

      {c.has && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 'none' }}>
          <div className="lbl">O que o app aprendeu</div>
          <div className="small">{c.learned >= 2
            ? 'Previsão baseada nos seus últimos ' + c.learned + ' ciclos: média de ' + c.len + ' dias (variou de ' + range + '). Os mais recentes pesam mais' + (c.sd > 4 ? '. Seus ciclos variam bastante, então a janela de previsão fica maior.' : '. Quanto mais você registra, mais certeira fica.')
            : 'Ainda aprendendo: com 2 ciclos registrados, a previsão passa a ser baseada em você, e não numa média de 28 dias.'}</div>
          <div>
            {sorted.slice(0, 6).map((p, i) => {
              const newer = i === 0 ? null : sorted[i - 1];
              const len = newer ? diffDays(p.start, newer.start) : null;
              return <div key={p.start} className="row"><span style={{ fontWeight: 600 }}>{dd(p.start)}</span><span className="small muted">{(len ? 'ciclo de ' + len + ' dias' : 'ciclo atual') + ' · ' + (p.days ? pl(p.days, 'dia', 'dias') + ' de fluxo' : 'em andamento')}</span></div>;
            })}
          </div>
        </div>
      )}
      <div className="tiny muted" style={{ flex: 'none' }}>Previsão estimada pelo seu histórico: não serve como método contraceptivo.</div>
    </SheetFrame>
  );
}

// ================= peso =================

function WeightCard() {
  const st = useStore();
  const [v, setV] = useState('');
  const ws = st.weights.slice(-12);
  const t = trend(ws);
  const save = () => { const n = parseFloat(v.replace(',', '.')); if (n > 30 && n < 250) { void st.saveWeight(n); setV(''); } };
  const input = (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <label htmlFor="peso-p" className="sr">Peso de hoje em kg</label>
      <input id="peso-p" className="field" inputMode="decimal" placeholder={st.weights.some(w => w.date === st.today) ? 'Corrigir o de hoje (kg)' : 'Peso de hoje (kg)'} value={v} onChange={e => setV(e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} style={{ flex: 1 }} />
      <button className="chip on" style={{ height: 48 }} onClick={save}>Salvar</button>
    </div>
  );
  if (t.length < 2) return (
    <div className="card" style={{ gap: 10 }}>
      <div className="lbl">Peso</div>
      <div className="small" style={{ fontSize: 14 }}>{t.length ? 'Primeira pesagem: ' + f1(t[0].kg) + ' kg. O gráfico aparece a partir da segunda.' : 'Pese-se uma vez por semana, no dia de pesar (Ajustes), em jejum. O gráfico mostra a tendência, não o susto de um dia.'}</div>
      {input}
    </div>
  );
  const vals = t.flatMap(x => [x.kg, x.avg]);
  const lo = Math.floor((Math.min(...vals) - 0.3) * 2) / 2, hi = Math.ceil((Math.max(...vals) + 0.3) * 2) / 2;
  const W = 300, H = 140, n = t.length;
  const X = (i: number) => 30 + (i * (W - 46)) / (n - 1);
  const Y = (k: number) => 12 + ((hi - k) / (hi - lo)) * (H - 30);
  const delta = t[n - 1].avg - t[0].avg;
  return (
    <div className="card" style={{ gap: 10 }}>
      <div className="lbl">Peso</div>
      <div style={{ display: 'flex', gap: 18, alignItems: 'flex-end' }}>
        <div><div className="h" style={{ fontSize: 30, fontWeight: 800 }}>{f1(t[n - 1].avg)} <span style={{ fontSize: 15 }}>kg</span></div><div className="tiny muted">tendência atual</div></div>
        <div><div className="h" style={{ fontSize: 22, fontWeight: 800, color: 'var(--blue-d)' }}>{(delta > 0 ? '+' : delta < 0 ? '−' : '') + f1(Math.abs(delta))} kg</div><div className="tiny muted">desde {shortDate(t[0].date)}</div></div>
      </div>
      <svg viewBox={'0 0 ' + W + ' ' + (H + 6)} width="100%" role="img" aria-label={'Peso: tendência ' + f1(t[n - 1].avg) + ' kg'}>
        {[hi, (hi + lo) / 2, lo].map(k => <g key={k}><line x1={30} x2={W} y1={Y(k)} y2={Y(k)} stroke="#ECEEE7" /><text x={24} y={Y(k) + 3} fontSize="9" textAnchor="end" fill="#565B55">{f1(k)}</text></g>)}
        <polyline points={t.map((x, i) => X(i) + ',' + Y(x.kg)).join(' ')} fill="none" stroke="#9DBBF5" strokeWidth="2" strokeLinejoin="round" />
        <polyline points={t.map((x, i) => X(i) + ',' + Y(x.avg)).join(' ')} fill="none" stroke="#2B5BD7" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
        {t.map((x, i) => {
          const ret = retentionDay(st.periods, x.date), lastP = i === n - 1;
          return <g key={x.date}>
            <circle cx={X(i)} cy={Y(x.kg)} r={4} fill="#fff" stroke={ret ? PINK : lastP ? '#2B5BD7' : '#9DBBF5'} strokeWidth={2} />
            {(i % 2 === 0 || lastP) && <text x={X(i)} y={H + 4} fontSize="9" textAnchor="middle" fill="#565B55">{shortDate(x.date)}</text>}
            {lastP && <text x={X(i)} y={Y(x.kg) - 8} fontSize="10" fontWeight="800" textAnchor="middle" fill="#1D3F99">{f1(x.kg)}</text>}
          </g>;
        })}
      </svg>
      <div className="tiny" style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 3, background: '#9DBBF5' }} />pesagem</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 4, background: '#2B5BD7' }} />tendência</span>
        {st.cycle.has && <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 9, height: 9, borderRadius: 5, border: '2px solid ' + PINK }} />retenção do ciclo</span>}
      </div>
      {input}
    </div>
  );
}

// ================= medidas =================

const FIELDS = {
  fita: { title: 'Medidas com fita', f: [['cintura', 'Cintura', 'cm'], ['quadril', 'Quadril', 'cm'], ['coxa', 'Coxa', 'cm'], ['braco', 'Braço', 'cm']] },
  bio: { title: 'Bioimpedância', f: [['gordura', '% gordura', '%'], ['magra', 'Massa magra', 'kg'], ['muscular', 'Massa muscular', 'kg'], ['agua', 'Água corporal', '%']] }
} as const;

function MeasureCard({ kind }: { kind: 'fita' | 'bio' }) {
  const st = useStore();
  const def = FIELDS[kind];
  const recs = st.measures.filter(m => m.kind === kind).sort((a, b) => a.date.localeCompare(b.date));
  const lastR = recs[recs.length - 1], prev = recs[recs.length - 2];
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const edit = () => setDraft(Object.fromEntries(def.f.map(([k]) => [k, lastR && lastR.date === st.today && lastR.v[k] ? String(lastR.v[k]).replace('.', ',') : ''])));
  const save = async () => {
    const v: Record<string, number> = {};
    for (const [k] of def.f) { const n = parseFloat((draft![k] || '').replace(',', '.')); if (n > 0) v[k] = n; }
    setDraft(null);
    if (!Object.keys(v).length) return;
    await db.measures.put({ id: kind + '|' + st.today, kind, date: st.today, v, updatedAt: Date.now() });
    if (kind === 'bio' && v.magra > 20) {
      const { goal } = kcalFromLean(v.magra), wasAuto = st.settings.kcalAuto;
      if (!wasAuto) await st.setSetting('kcalAuto', true);
      st.say('Bioimpedância salva. Meta recalculada: ' + goal + ' kcal', wasAuto ? undefined : () => void st.setSetting('kcalAuto', false));
      return;
    }
    st.say(kind === 'bio' ? 'Bioimpedância salva' : 'Medidas salvas');
  };
  const lean = lastR?.v.magra;
  return (
    <div className="card" style={{ gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div className="lbl">{def.title}</div>
          <div className="tiny muted" style={{ marginTop: 2 }}>{lastR ? 'Medido em ' + dd(lastR.date) + (prev ? ' · comparado com ' + dd(prev.date) : '') : 'Ainda sem medição'}</div>
        </div>
        <button className={'chip' + (draft ? ' on' : '')} style={{ height: 40 }} onClick={() => (draft ? void save() : edit())}>{draft ? 'Salvar' : lastR ? 'Nova medição' : 'Preencher'}</button>
      </div>
      <div className="grid2">
        {def.f.map(([k, label, u]) => {
          const val = lastR?.v[k], pv = prev?.v[k];
          const diff = val !== undefined && pv !== undefined ? val - pv : null;
          return (
            <div key={k} style={{ background: kind === 'fita' ? 'var(--bg)' : '#fff', border: kind === 'bio' ? '1px dashed #C9CCC4' : 0, borderRadius: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label htmlFor={kind + k} className="tiny muted" style={{ fontWeight: 600 }}>{label}</label>
              {draft
                ? <input id={kind + k} className="field" inputMode="decimal" placeholder={u} value={draft[k]} onChange={e => setDraft({ ...draft, [k]: e.target.value })} style={{ height: 40 }} />
                : <div className="h" style={{ fontSize: 22, fontWeight: 800 }}>{val !== undefined ? f1(val).replace(',0', '') + ' ' + u : '— ' + u}</div>}
              {!draft && diff !== null && Math.abs(diff) >= 0.1 && <div className="tiny" style={{ color: 'var(--blue-d)', fontWeight: 600 }}>{(diff > 0 ? '+' : '−') + f1(Math.abs(diff)) + ' ' + u}</div>}
            </div>
          );
        })}
      </div>
      <div className="small" style={kind === 'bio' ? { background: 'var(--bg)', borderRadius: 14, padding: '12px 14px' } : undefined}>
        {kind === 'fita' ? 'Se o peso parar mas a cintura cair, você está perdendo gordura e ganhando músculo.'
          : lean ? 'Com sua massa magra, o gasto em repouso é ~' + kcalFromLean(lean).bmr + ' kcal (Katch-McArdle). Meta do dia: ' + st.goals.kcal + ' kcal.'
          : 'Quando fizer a bioimpedância, preencha aqui: com a massa magra, a meta de calorias fica mais precisa (hoje: ' + st.goals.kcal + (st.kcal ? ', pelo peso, altura e idade' : '') + ').'}
      </div>
    </div>
  );
}
