import { useEffect, useRef, useState } from 'react';
import { useStore, type Store } from '../store';
import { HIIT, HIIT_VIDEO, RUN_WARM_VIDEO, SNAME, hiitRounds, run } from '../domain/plan';
import {
  announce, askCalibration, calibrate, cardioBlocks, cardioPushes, elapsedOf, fmt, kcalUntil, position, totalSec,
  type Block, type CardioRun, type CardioSel, type Feel, type Machine
} from '../domain/cardio';
import type { Entry } from '../domain/workout';
import { chime, ensureAudio, keepAwake, logError, speak } from '../device';
import { syncCardio } from '../push';
import { IVideo } from '../ui/Icons';

const dec = (v: number) => v.toFixed(1).replace('.', ',');
const DURS = [10, 20, 30, 45, 60];
type CardioEntry = Extract<Entry, { kind: 'cardio' }>;

/** Cardio a partir de um item do treino de hoje. */
function fromEntry(e: CardioEntry, st: Store): CardioRun {
  const sel: CardioSel = e.ck === 'run' ? { ck: 'run', key: e.key as CardioSel['key'] } : e.ck === 'hiit' ? { ck: 'hiit', key: 'C' } : { ck: 'free', dur: e.dur || 20, leve: e.leve };
  return { date: st.today, sel, machine: e.machine || st.settings.machine, entryId: e.id, base: 0, startedAt: null, calAt: -1 };
}

/** O que aparece ao abrir a aba sem nada em andamento: o cardio de hoje que falta, senão um livre. */
export function defaultRun(st: Store): CardioRun {
  const cs = st.workout.entries.filter((x): x is CardioEntry => x.kind === 'cardio');
  const e = cs.find(x => !x.done) || cs[0];
  if (e) return fromEntry(e, st);
  return { date: st.today, sel: { ck: 'free', dur: 20 }, machine: st.settings.machine, entryId: null, base: 0, startedAt: null, calAt: -1 };
}

export function openCardio(st: Store, e: CardioEntry) {
  const r = st.crun;
  if (!(r && r.entryId === e.id && !r.done)) st.setCrun(fromEntry(e, st));
  st.setTab('cardio'); st.setSheet(null);
}

const blocksOf = (r: CardioRun, st: Store) => cardioBlocks(r.sel, r.machine, st.w, st.settings.z1, st.settings.z3);

/** Marca o cardio como feito no treino de hoje (vai para o backup). */
async function markDone(r: CardioRun, st: Store, sec: number) {
  const wk = st.workout;
  const idx = r.entryId ? wk.entries.findIndex(x => x.id === r.entryId) : -1;
  const entries = wk.entries.slice();
  if (idx >= 0) entries[idx] = { ...entries[idx], done: true, sec } as Entry;
  else entries.push({
    id: 'c' + Date.now(), kind: 'cardio', ck: r.sel.ck, key: r.sel.key, machine: r.machine, dur: r.sel.dur,
    label: r.sel.ck === 'free' ? (r.machine === 'bike' ? 'Bike' : 'Esteira') : undefined, done: true, sec
  });
  await st.saveWorkout({ ...wk, entries });
}

/** Fica no App: bipa a cada troca de bloco e fecha o cardio, mesmo com outra aba aberta. */
export function useCardioTicker() {
  const st = useStore();
  const [now, setNow] = useState(Date.now());
  const lastIdx = useRef<number | null>(null);
  const lastTick = useRef(-1);
  const closed = useRef<number | null>(null); // evita marcar duas vezes o mesmo cardio
  const r = st.crun;
  const playing = !!(r && r.startedAt);
  useEffect(() => {
    if (!playing) { lastIdx.current = null; return; }
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [playing]);
  useEffect(() => {
    if (!r || !r.startedAt) return;
    void keepAwake(true);
    const blocks = blocksOf(r, st), total = totalSec(blocks), t = elapsedOf(r, now, total);
    const visible = document.visibilityState === 'visible';
    if (t >= total) {
      if (closed.current === r.startedAt) return;
      closed.current = r.startedAt;
      if (st.settings.sound && visible) chime('end');
      st.setCrun({ ...r, base: total, startedAt: null, done: true });
      void keepAwake(false);
      void markDone(r, st, total).then(() => st.say('Cardio concluído! Ficou marcado no treino de hoje.'));
      return;
    }
    const p = position(blocks, t);
    if (lastIdx.current !== null && p.idx !== lastIdx.current && st.settings.sound && visible) { chime('block'); speak(announce(blocks[p.idx])); }
    // contagem 3-2-1 antes de trocar (uma vez por segundo)
    if (st.settings.sound && visible && p.left <= 3 && p.left >= 1 && lastTick.current !== t) { lastTick.current = t; chime('tick'); }
    lastIdx.current = p.idx;
  }, [now, r, st]);

  // notificações na hora de cada troca: tocam mesmo com a tela bloqueada (precisa dos lembretes ligados)
  const key = r && r.startedAt ? r.startedAt + '|' + r.base + '|' + JSON.stringify(r.sel) + '|' + r.machine : '';
  const sent = useRef('');
  useEffect(() => {
    if (key === sent.current) return;
    const had = sent.current !== '';
    sent.current = key;
    if (!key) { if (had) syncCardio([]).catch(logError); return; }
    const blocks = blocksOf(r!, st);
    syncCardio(cardioPushes(blocks, Math.floor(r!.base), r!.startedAt!)).catch(logError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!r || !r.startedAt) return null;
  const blocks = blocksOf(r, st), total = totalSec(blocks), t = elapsedOf(r, now, total);
  const p = position(blocks, t);
  return { title: blocks[p.idx].title, left: p.left };
}

export default function Cardio() {
  const st = useStore();
  const { settings, w } = st;
  const r = st.crun || defaultRun(st);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!r.startedAt) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [r.startedAt]);

  const blocks = blocksOf(r, st);
  const total = totalSec(blocks);
  const t = elapsedOf(r, now, total);
  const pos = position(blocks, t);
  const cb = blocks[pos.idx], nb: Block | undefined = blocks[pos.idx + 1];
  const kg = st.weights.length ? st.weights[st.weights.length - 1].kg : 60;
  const started = t > 0 || !!r.startedAt;
  const live = started && !r.done; // em andamento: o cronômetro vai para o topo

  /** Trocar o tipo/máquina/tempo zera o cardio (pergunta se já começou). */
  const change = (patch: Partial<CardioRun>) => {
    if (started && !r.done && !confirm('Trocar agora zera o cardio em andamento. Trocar?')) return;
    if (patch.machine) void st.setSetting('machine', patch.machine);
    st.setCrun({ ...r, ...patch, base: 0, startedAt: null, calAt: -1, done: false });
  };
  const pickMode = (ck: CardioSel['ck']) => {
    if (r.sel.ck === ck) return;
    const today = st.workout.entries.filter((x): x is CardioEntry => x.kind === 'cardio');
    const e = ck === 'free' ? undefined : today.find(x => x.ck === ck);
    if (e) { change({ ...fromEntry(e, st) }); return; }
    const key = ck === 'run' ? ((st.todaySessions.find(k => k[0] === 'R') || 'R1') as CardioSel['key']) : 'C';
    change({ sel: ck === 'free' ? { ck, dur: 20 } : { ck, key }, entryId: null });
  };
  const pickRun = (key: 'R1' | 'R2' | 'R3') => {
    const e = st.workout.entries.find(x => x.kind === 'cardio' && x.key === key);
    change({ sel: { ck: 'run', key }, entryId: e ? e.id : null });
  };

  const play = () => {
    ensureAudio();
    if (r.startedAt) { st.setCrun({ ...r, base: t, startedAt: null }); void keepAwake(false); return; }
    if (r.done || t >= total) { st.setCrun({ ...r, base: 0, startedAt: Date.now(), calAt: -1, done: false }); if (settings.sound) chime('block'); return; }
    if (t === 0 && settings.sound) { chime('block'); speak(announce(cb)); }
    st.setCrun({ ...r, base: t, startedAt: Date.now() });
  };
  const skip = () => {
    ensureAudio();
    const end = pos.start + cb.sec;
    if (end >= total) {
      if (!confirm('Encerrar o cardio agora e marcar como feito?')) return;
      if (settings.sound) chime('end');
      st.setCrun({ ...r, base: total, startedAt: null, done: true });
      void keepAwake(false);
      void markDone(r, st, Math.max(t, 60)).then(() => st.say('Cardio marcado como feito.'));
      return;
    }
    if (settings.sound) chime('block');
    st.setCrun({ ...r, base: end, startedAt: r.startedAt ? Date.now() : null });
  };
  const calib = (f: Feel) => {
    const prev = settings.z3, nz = calibrate(prev, f);
    st.setCrun({ ...r, calAt: pos.idx });
    if (nz !== prev) void st.setSetting('z3', nz);
    st.say(nz === prev ? 'Mantendo ' + dec(nz) + ' km/h nos tiros' : 'Próximos tiros a ' + dec(nz) + ' km/h', nz === prev ? undefined : () => void st.setSetting('z3', prev));
  };

  const rp = r.sel.ck === 'run' && r.sel.key && r.sel.key !== 'C' ? run(r.sel.key, w) : null;
  const legend: [string, string][] = r.sel.ck === 'hiit' ? [['exercício 20 s', '#2B5BD7'], ['pausa 10 s', '#DCE0D6']]
    : r.sel.ck === 'run' ? [['Z1 · conversa normal', '#DCE0D6'], ['Z3 · fala com dificuldade', '#2B5BD7']]
    : [['leve', '#DCE0D6'], ['médio', '#9DBBF5'], ['forte', '#2B5BD7']];
  const playLabel = r.startedAt ? 'Pausar' : r.done || t >= total ? 'Recomeçar' : t > 0 ? 'Continuar' : 'Começar';
  const showCal = askCalibration(r, blocks, pos.idx) && t > 0;

  return (
    <>
      <div style={{ paddingTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 10 }}>
        <div>
          <div className="lbl">Cardio guiado</div>
          <h1 className="h" style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>Sem relógio, pela fala</h1>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 'none' }}>
          <button className="chip" style={{ background: '#fff' }} onClick={() => { ensureAudio(); const on = !settings.sound; void st.setSetting('sound', on); if (on) chime('block'); }}>
            {settings.sound ? 'Som ligado' : 'Som desligado'}
          </button>
          {settings.sound && <button className="chip" style={{ background: '#fff', height: 36, fontSize: 13 }} onClick={() => { ensureAudio(); chime('block'); speak(announce(nb || cb)); }}>Testar som</button>}
        </div>
      </div>

      {/* em andamento, o cronômetro sobe para o topo (order) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {!live && (
        <div className="seg" style={{ background: '#fff' }}>
          {([['run', 'Corrida'], ['hiit', 'Abdominal'], ['free', 'Livre']] as const).map(([id, l]) => (
            <button key={id} className={r.sel.ck === id ? 'on' : ''} onClick={() => pickMode(id)}>{l}</button>
          ))}
        </div>
      )}
      {rp && r.sel.key && (
        <div className="card">
          {!live && <div className="seg">
            {(['R1', 'R2', 'R3'] as const).map(k => <button key={k} className={r.sel.key === k ? 'on' : ''} onClick={() => r.sel.key !== k && pickRun(k)}>{SNAME[k]}</button>)}
          </div>}
          <div className="lbl">Semana {w + 1}{st.todaySessions.includes(r.sel.key) ? ' · a de hoje' : ''}</div>
          <h2 className="h" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.15 }}>{rp.name}</h2>
          <div className="small" style={{ fontSize: 14 }}>{rp.structure}</div>
          {r.machine === 'esteira' && <div className="grid2">
            <div style={{ background: 'var(--bg)', borderRadius: 14, padding: '10px 12px' }}>
              <div className="tiny" style={{ fontWeight: 700 }}>Z1 · leve</div>
              <div className="h" style={{ fontSize: 20, fontWeight: 800 }}>{dec(settings.z1)} km/h</div>
              <div className="tiny">Caminhada. Conversa normal.</div>
            </div>
            <div style={{ background: '#DCE6FD', borderRadius: 14, padding: '10px 12px', color: 'var(--blue-d)' }}>
              <div className="tiny" style={{ fontWeight: 700, color: 'inherit' }}>Z3 · moderado</div>
              <div className="h" style={{ fontSize: 20, fontWeight: 800 }}>{dec(settings.z3)} km/h</div>
              <div className="tiny" style={{ color: 'inherit' }}>Trote. Frases curtas, com dificuldade.</div>
            </div>
          </div>}
          <div className="tiny muted">Depois de cada tiro o app pergunta como foi e ajusta a velocidade dos próximos.</div>
          <div className="grid2">
            <a className="ghost" href={RUN_WARM_VIDEO} target="_blank" rel="noreferrer"><IVideo size={18} />Aquecimento</a>
            <a className="ghost" href={rp.video} target="_blank" rel="noreferrer"><IVideo size={18} />Vídeo</a>
          </div>
        </div>
      )}

      {r.sel.ck === 'hiit' && (
        <div className="card">
          <div className="lbl">Semana {w + 1} · Treino C</div>
          <h2 className="h" style={{ fontSize: 22, fontWeight: 800 }}>20 s de esforço, 10 s de pausa</h2>
          <div className="small" style={{ fontSize: 14 }}>{hiitRounds(w)} rodadas da sequência (2 vezes cada exercício):</div>
          <div>{HIIT.map((h, k) => <div key={h} className="row"><span style={{ width: 22, fontWeight: 700 }} className="muted">{k + 1}</span><span style={{ flex: 1, fontWeight: 600 }}>{h}</span></div>)}</div>
          <a className="ghost" href={HIIT_VIDEO} target="_blank" rel="noreferrer"><IVideo size={18} />Ver os exercícios</a>
        </div>
      )}

      {r.sel.ck === 'free' && (
        <div className="card">
          <div className="lbl">Quanto tempo você tem hoje?</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
            {DURS.map(d => <button key={d} className={'chip' + (r.sel.dur === d ? ' on' : '')} style={{ padding: 0, fontSize: 13 }} onClick={() => r.sel.dur !== d && change({ sel: { ck: 'free', dur: d } })}>{d} min</button>)}
          </div>
        </div>
      )}

      {!live && r.sel.ck !== 'hiit' && (
        <div className="grid2">
          {(['esteira', 'bike'] as Machine[]).map(m => <button key={m} className={'chip' + (r.machine === m ? ' on' : '')} style={r.machine === m ? undefined : { background: '#fff' }} onClick={() => r.machine !== m && change({ machine: m })}>{m === 'esteira' ? 'Esteira' : 'Bike'}</button>)}
        </div>
      )}

      <div className="card" style={{ background: 'var(--dark)', color: '#fff', gap: 14, order: live ? -1 : 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
          <div className="lbl" style={{ color: '#C9CCC4' }}>{r.done ? 'Concluído' : 'Bloco ' + (pos.idx + 1) + ' de ' + blocks.length}</div>
          <div style={{ fontSize: 13, color: '#C9CCC4' }}>{fmt(t)} / {fmt(total)} · ≈ {kcalUntil(blocks, total, kg)} kcal</div>
        </div>
        <div style={{ display: 'flex', gap: 2, height: 14, borderRadius: 7, overflow: 'hidden' }} aria-hidden="true">
          {blocks.map((b, k) => <div key={k} style={{ flex: b.sec + ' 1 0', background: b.color, opacity: k < pos.idx || r.done ? 0.35 : 1 }} />)}
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 11, color: '#C9CCC4' }}>
          {legend.map(([l, c]) => <span key={l} style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 3, background: c }} />{l}</span>)}
        </div>
        {r.done ? (
          <div>
            <div className="h" style={{ fontSize: 28, fontWeight: 800, color: 'var(--lime)', lineHeight: 1.1 }}>Feito!</div>
            <div style={{ fontSize: 15, marginTop: 4 }}>{fmt(total)} de cardio, ≈ {kcalUntil(blocks, total, kg)} kcal. Já está marcado no treino de hoje.</div>
          </div>
        ) : (
          <>
            <div>
              <div className="h" style={{ fontSize: 28, fontWeight: 800, color: 'var(--lime)', lineHeight: 1.1 }}>{cb.title}</div>
              <div style={{ fontSize: 15, marginTop: 4 }}>{cb.target}</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
              <div className="h" role="timer" style={{ fontSize: 56, fontWeight: 800, lineHeight: 1 }}>{fmt(pos.left)}</div>
              <div style={{ textAlign: 'right', fontSize: 13, color: '#C9CCC4', lineHeight: 1.5 }}>Depois:<br /><strong style={{ color: '#fff' }}>{nb ? nb.title : 'Fim!'}</strong></div>
            </div>
            <div style={{ height: 6, borderRadius: 3, background: '#2F3233', overflow: 'hidden' }}>
              <div style={{ height: 6, background: 'var(--lime)', width: Math.round((100 * (cb.sec - pos.left)) / cb.sec) + '%' }} />
            </div>
          </>
        )}
        {showCal && !r.done && (
          <div style={{ background: '#2A2D2E', borderRadius: 16, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Como foi esse tiro?</div>
            <div className="grid3">
              {([['facil', 'Fácil'], ['ok', 'No ponto'], ['pesado', 'Pesado']] as [Feel, string][]).map(([f, l]) => <button key={f} className="chip" style={{ background: '#fff', padding: '0 6px', fontSize: 13 }} onClick={() => calib(f)}>{l}</button>)}
            </div>
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: r.done ? '1fr' : '2fr 1fr', gap: 8 }}>
          <button className="btn lime" onClick={play}>{playLabel}</button>
          {!r.done && <button className="btn" style={{ background: '#2F3233', color: '#fff', fontSize: 14 }} onClick={skip}>{pos.idx === blocks.length - 1 ? 'Encerrar' : 'Pular bloco'}</button>}
        </div>
        {live && !r.startedAt && <button className="ghost" style={{ background: '#2F3233', color: '#fff' }} onClick={() => { if (confirm('Zerar este cardio para trocar o tipo ou a máquina?')) st.setCrun({ ...r, base: 0, startedAt: null, calAt: -1, done: false }); }}>Zerar e trocar o cardio</button>}
        <div className="tiny" style={{ color: '#C9CCC4' }}>
          {settings.sound ? 'Bipe a cada troca de bloco, por cima da música.' : 'Som desligado.'} A tela fica acesa; se bloquear, o tempo continua contando e o app se atualiza quando você voltar.
        </div>
      </div>

      </div>
      <a className="card" href="https://open.spotify.com/" target="_blank" rel="noreferrer" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, textDecoration: 'none', color: 'var(--ink)' }}>
        <div style={{ width: 44, height: 44, borderRadius: 14, background: 'var(--dark)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#D4F36B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></svg>
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700 }}>Abrir o Spotify</div>
          <div className="tiny muted">Os bipes tocam por cima da música.</div>
        </div>
      </a>
    </>
  );
}
