import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useStore } from '../store';
import { EQUIP, HIIT, HIIT_VIDEO, LIB, REPS, RUN_WARM_VIDEO, SNAME, WARM, etapa, hiitRounds, run, yt } from '../domain/plan';
import { bodyweightAdvice, loadTxt, nextLoad, roundStep, type Feel } from '../domain/progression';
import { blockOf, currentLoad, entryDone, entryProgress, libEntry, type BlockEntry, type Entry, type Workout } from '../domain/workout';
import { chime, ensureAudio, keepAwake } from '../device';
import { openCardio } from './Cardio';
import { IArrow, ICheck, IInfo, IMinus, IPlus, ISwap, IVideo } from '../ui/Icons';

const TYPE = {
  meta: ['Meta de repetição', '#ECEEE7', 'Faça as repetições com uma carga desafiadora: no fim, sobrar só 1–2 no tanque.'],
  bi: ['Bi-set', '#E6EDFD', 'Os dois exercícios seguidos, sem pausa entre eles. O descanso vem depois do par.'],
  drop: ['Drop-set', '#FFE9C7', 'Na última série, ao terminar, tire ~30% da carga e continue até não conseguir mais.'],
  pir: ['Pirâmide', '#E9F8C2', 'A carga sobe a cada série: comece mais leve e termine na carga do dia.'],
  warm: ['Aquecimento', '#E9F8C2', '']
} as const;

const restTxt = (s: number) => (s >= 60 && s % 60 === 0 ? s / 60 + ' min' : s + ' s');
const kgShort = (assist: boolean | undefined, kg: number) => (kg > 0 ? String(kg).replace('.', ',') + ' kg' + (assist ? ' de ajuda' : '') : 'peso do corpo');

export default function Treino() {
  const st = useStore();
  const { workout, w, settings, loads, cur, setCur } = st;
  const entries = workout.entries;
  const i = Math.min(cur, Math.max(0, entries.length - 1));
  const e = entries[i] as Entry | undefined;
  const [cueFor, setCueFor] = useState<string | null>(null);

  // tela acesa enquanto treina
  useEffect(() => {
    const on = entries.length > 0 && !workout.finished;
    void keepAwake(on);
    const f = () => { if (document.visibilityState === 'visible') void keepAwake(on); };
    document.addEventListener('visibilitychange', f);
    return () => { document.removeEventListener('visibilitychange', f); void keepAwake(false); };
  }, [entries.length, workout.finished]);

  // ao abrir, vai para o primeiro item não feito
  useEffect(() => {
    const first = entries.findIndex(x => !entryDone(x));
    if (first > 0 && cur === 0) setCur(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = (entriesNext: Entry[], extra?: Partial<Workout>) => st.saveWorkout({ ...workout, entries: entriesNext, ...extra });
  const updEntry = (patch: Partial<Entry>) => { const arr = entries.slice(); arr[i] = { ...arr[i], ...patch } as Entry; return save(arr); };

  const view = useMemo(() => (e && e.kind === 'block' ? blockOf(e, w, st.eq) : null), [e, w, st.eq]);
  const exs = view ? view.exs.map(x => ({ ...x, kgNow: currentLoad(x, loads.get(x.n), w) })) : [];
  const nextR = st.nextReps;

  if (workout.finished) return <Summary />;

  const totalSets = entries.reduce((a, x) => a + (x.kind === 'block' ? x.done.length : 0), 0);
  const doneSets = entries.reduce((a, x) => a + (x.kind === 'block' ? x.done.filter(Boolean).length : 0), 0);
  const header = workout.mode === 'meu' ? workout.title || 'Meu treino' : workout.mode === 'leve' ? 'Treino leve' : workout.mode === 'livre' ? 'Treino livre'
    : workout.sessions.filter(k => k.length === 1 && k !== 'C').map(k => 'Treino ' + k).join(' + ') || workout.sessions.map(k => SNAME[k]).join(' + ') || 'Treino';

  const finish = () => { ensureAudio(); if (settings.sound) chime('end'); st.setRestEnd(null); void save(entries, { finished: true }); };
  const goNext = () => { if (i < entries.length - 1) { setCur(i + 1); st.setRestEnd(null); } else finish(); };

  // ---------- bloco
  let blockUi = null;
  if (e && e.kind === 'block' && view) {
    const be = e as BlockEntry;
    const isBi = exs.length > 1;
    const repsN = typeof view.reps === 'number' ? view.reps : 12;
    const ti = TYPE[view.type];
    const allDone = be.done.every(Boolean);
    const askFeel = allDone || Object.keys(be.feel).length > 0;
    const pyr = [0.8, 0.9, 1];

    const toggleSet = (k: number) => {
      ensureAudio();
      const dn = be.done.slice(); dn[k] = !dn[k];
      void updEntry({ done: dn });
      st.setRestEnd(dn[k] && !(k === 2 && i === entries.length - 1) ? Date.now() + view.rest * 1000 : null);
    };
    const pickFeel = async (k: number, f: Feel) => {
      const x = exs[k];
      await updEntry({ feel: { ...be.feel, [k]: f } });
      if (x.kgNow > 0 && typeof view.reps === 'number') {
        const nr = be.lib !== undefined ? view.reps : nextR;
        await st.saveLoad({ name: x.n, kg: nextLoad(x, x.kgNow, view.reps, f, nr), fromWeek: w + 1, prevKg: x.kgNow });
      }
    };
    const adjust = async (k: number, dir: 1 | -1) => {
      const x = exs[k];
      const nk = Math.max(0, Math.round((x.kgNow + dir * x.step) * 10) / 10);
      await st.saveLoad({ name: x.n, kg: nk, fromWeek: w, prevKg: x.kgNow });
    };
    const eqName = (k: string) => (EQUIP.find(q => q[0] === k) || [k, k])[1].toLowerCase();

    blockUi = (
      <>
        <div className="card">
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span className="tiny muted" style={{ fontWeight: 700 }}>{be.lib !== undefined ? (be.extra ? 'Extra' : workout.mode === 'meu' ? 'Seu treino' : 'Livre') : 'Bloco ' + String((be.bi ?? 0) + 1).padStart(2, '0')}</span>
            <span className="pill" style={{ background: ti[1] }}>{ti[0]}</span>
          </div>
          {exs.map((x, k) => {
            const ck = be.id + ':' + k;
            return (
              <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: k ? '1px solid var(--line)' : 0, paddingTop: k ? 12 : 0 }}>
                {x.swapped && <div className="pill" style={{ background: '#E6EDFD', color: 'var(--blue-d)', fontWeight: 600, borderRadius: 10, lineHeight: 1.35 }}>
                  {x.manual ? 'Você trocou: no lugar de ' + x.original : 'Sem ' + (x.missing || []).map(eqName).join(' e ') + ' na academia → no lugar de ' + x.original}
                </div>}
                <div>
                  <h2 className="h" style={{ fontSize: isBi ? 21 : 26, fontWeight: 800, lineHeight: 1.1 }}>{x.n}</h2>
                  <div className="small muted" style={{ marginTop: 3 }}>{x.g}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg)', borderRadius: 14, padding: 6 }}>
                  <button className="x" style={{ background: '#fff' }} aria-label={'Diminuir carga de ' + x.n} onClick={() => adjust(k, -1)} disabled={!(x.kgNow > 0)}><IMinus size={16} /></button>
                  <div style={{ flex: 1, textAlign: 'center', fontWeight: 700, fontSize: 15 }}>{loadTxt(x, x.kgNow)}</div>
                  <button className="x" style={{ background: '#fff' }} aria-label={'Aumentar carga de ' + x.n} onClick={() => adjust(k, 1)}><IPlus size={16} /></button>
                </div>
                <div className="grid3">
                  <button className="ghost tall" onClick={() => { st.setSwapTarget({ idx: k, name: x.n, g: x.g }); st.setSheet('swap'); }}><ISwap size={18} />Trocar</button>
                  <a className="ghost tall" href={x.video} target="_blank" rel="noreferrer"><IVideo size={18} />Vídeo</a>
                  <button className="ghost tall" aria-expanded={cueFor === ck} style={{ background: cueFor === ck ? 'var(--blue-l)' : undefined }} onClick={() => setCueFor(cueFor === ck ? null : ck)}><IInfo size={18} />Como fazer</button>
                </div>
                {cueFor === ck && <div className="small" style={{ background: 'var(--bg)', borderRadius: 14, padding: '12px 14px', fontSize: 14 }}>{x.cue}</div>}
              </div>
            );
          })}
          <div style={{ background: 'var(--bg)', borderRadius: 14, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div className="tiny muted" style={{ fontWeight: 700 }}>FAÇA HOJE</div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{be.done.length} {be.done.length === 1 ? 'série' : 'séries'} · {view.reps}{typeof view.reps === 'number' ? (isBi ? ' reps cada' : ' reps') : ''} · descanso {restTxt(view.rest)}{isBi ? ' depois do par' : ''}</div>
            {ti[2] && <div className="small">{ti[2]}</div>}
            <div className="tiny muted">{be.lib === undefined ? 'Semana ' + (w + 1) + ' · etapa ' + etapa(w) + '. Ajuste a carga no − / + se o aparelho for diferente.' : 'Carga inicial sugerida; o app ajusta pela sua resposta.'}</div>
          </div>
        </div>

        <div className="card" style={{ gap: 4 }}>
          <div className="lbl" style={{ paddingBottom: 6 }}>Séries</div>
          {be.done.map((_, k) => {
            const txt = exs.map(x => (isBi ? x.n.split(' ')[0] + ' ' : '') + kgShort(x.assist, view.type === 'pir' && x.kgNow > 0 ? roundStep(x.kgNow * pyr[k], x.step) : x.kgNow)).join(' · ');
            const last = k === be.done.length - 1;
            const note = view.type === 'drop' && last ? 'Drop: no fim, tire ~30% e vá até não conseguir' : view.type === 'pir' ? ['Mais leve para começar', 'Sobe um pouco', 'Carga do dia'][k] : last && k > 0 ? 'Última: capriche na descida' : isBi ? 'Um exercício atrás do outro' : 'Sobrar 1–2 repetições';
            return (
              <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderTop: '1px solid var(--line)' }}>
                <div style={{ width: 24, fontSize: 13, fontWeight: 700, color: 'var(--muted)' }}>{k + 1}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.3 }}>{txt}</div>
                  <div className="tiny muted">{view.reps}{typeof view.reps === 'number' ? ' reps' : ''}{isBi ? ' cada' : ''} · {note}</div>
                </div>
                <button onClick={() => toggleSet(k)} aria-label={'Série ' + (k + 1) + (be.done[k] ? ' feita' : ' por fazer')} aria-pressed={be.done[k]}
                  style={{ width: 48, height: 48, borderRadius: 14, border: 0, cursor: 'pointer', flex: 'none', background: be.done[k] ? 'var(--lime)' : 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <ICheck size={22} stroke={be.done[k] ? '#141614' : '#8A8F88'} />
                </button>
              </div>
            );
          })}
        </div>

        {askFeel && (
          <div className="card" style={{ border: '2px solid var(--blue)' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>Como foi a carga?</div>
              <div className="small muted" style={{ marginTop: 2 }}>Sua resposta calcula o peso do próximo treino.</div>
            </div>
            {exs.map((x, k) => {
              const f = be.feel[k];
              let advice = '';
              if (f) {
                if (!(x.kgNow > 0)) advice = bodyweightAdvice(repsN, f);
                else {
                  const rec = loads.get(x.n);
                  const nk = rec && rec.fromWeek > w ? rec.kg : x.kgNow;
                  advice = { leve: 'Estava leve.', ok: 'Na medida.', pesado: 'Pesou, tudo bem.' }[f] + (be.lib !== undefined ? ' Próxima vez: ' : ' Semana que vem (' + nextR + ' reps): ') + loadTxt(x, nk) + '.';
                }
              }
              return (
                <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {isBi && <div style={{ fontSize: 13, fontWeight: 700 }}>{x.n}</div>}
                  <div className="grid3">
                    {([['leve', 'Leve'], ['ok', 'Na medida'], ['pesado', 'Pesado']] as [Feel, string][]).map(([id, label]) => (
                      <button key={id} className={'chip' + (f === id ? ' on' : '')} style={{ padding: '0 6px', fontSize: 13 }} onClick={() => pickFeel(k, id)}>{label}</button>
                    ))}
                  </div>
                  {advice && <div className="small" style={{ background: 'var(--bg)', borderRadius: 14, padding: '10px 12px' }}>{advice}</div>}
                </div>
              );
            })}
          </div>
        )}
        {be.lib !== undefined && i === entries.length - 1 && <NextSuggestion />}
      </>
    );
  }

  // ---------- aquecimento
  let warmUi = null;
  if (e && e.kind === 'warm') {
    const W = WARM[e.warm];
    warmUi = (
      <div className="card">
        <span className="pill" style={{ background: '#E9F8C2', color: '#3A4416' }}>Aquecimento</span>
        <h2 className="h" style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.15 }}>{W.name}</h2>
        <div className="small" style={{ fontSize: 14 }}>{W.note}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          {W.videos.map(([l, id]) => <a key={id} className="ghost" style={{ flex: 1 }} href={yt(id)} target="_blank" rel="noreferrer"><IVideo size={18} />{l}</a>)}
        </div>
        <button className="btn lime" onClick={async () => { await updEntry({ done: true }); goNext(); }}>{e.done ? 'Feito · ir para o próximo' : 'Feito, próximo'}</button>
      </div>
    );
  }

  // ---------- cardio: o timer guiado fica na aba Cardio
  let cardioUi = null;
  if (e && e.kind === 'cardio') {
    let title = '', descr = '', extra = null as ReactNode, video: string | null = null;
    if (e.ck === 'run' && e.key && e.key[0] === 'R') {
      const r = run(e.key as 'R1' | 'R2' | 'R3', w);
      title = SNAME[e.key] + ' · ' + r.name; descr = r.structure; video = r.video;
      extra = <div className="small" style={{ color: '#C9CCC4' }}>Sem relógio: <strong style={{ color: '#fff' }}>Z1</strong> = caminhada ~{settings.z1.toFixed(1).replace('.', ',')} km/h, conversa normal. <strong style={{ color: '#fff' }}>Z3</strong> = trote ~{settings.z3.toFixed(1).replace('.', ',')} km/h, fala frases curtas com dificuldade.</div>;
    } else if (e.ck === 'hiit') {
      title = 'Treino C · Abdominal HIIT'; descr = hiitRounds(w) + ' rodadas: 20 s de exercício, 10 s de pausa'; video = HIIT_VIDEO;
      extra = <div className="small" style={{ color: '#C9CCC4' }}>{HIIT.map((h, k) => (k + 1) + '. ' + h).join(' · ')} (2× cada por rodada)</div>;
    } else {
      title = (e.label || 'Cardio') + ' · ' + (e.dur || 10) + ' min'; descr = 'Ritmo leve, conseguindo conversar.';
    }
    cardioUi = (
      <div className="card" style={{ background: 'var(--dark)', color: '#fff' }}>
        <div className="lbl" style={{ color: '#C9CCC4' }}>Cardio</div>
        <h2 className="h" style={{ fontSize: 24, fontWeight: 800, color: 'var(--lime)', lineHeight: 1.15 }}>{title}</h2>
        <div style={{ fontSize: 14, lineHeight: 1.45 }}>{descr}</div>
        {extra}
        {(video || e.ck === 'run') && <div className="grid2">
          {e.ck === 'run' && <a className="ghost" style={{ background: '#2F3233', color: '#fff' }} href={RUN_WARM_VIDEO} target="_blank" rel="noreferrer">Aquecimento</a>}
          {video && <a className="ghost" style={{ background: '#2F3233', color: '#fff' }} href={video} target="_blank" rel="noreferrer">Vídeo</a>}
        </div>}
        {e.done
          ? <button className="btn lime" onClick={goNext}>Feito ✓ · ir para o próximo</button>
          : <button className="btn lime" onClick={() => { ensureAudio(); openCardio(st, e); }}>Abrir o cardio guiado</button>}
        <button className="ghost" style={{ background: '#2F3233', color: '#fff' }} onClick={async () => { await updEntry({ done: !e.done }); if (!e.done) goNext(); }}>{e.done ? 'Desmarcar' : 'Já fiz, marcar como feito'}</button>
      </div>
    );
  }

  return (
    <>
      <div style={{ paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
          <div className="lbl">{header}{entries.length ? ' · ' + (i + 1) + ' de ' + entries.length : ''}</div>
          {entries.length > 0 && <div className="small muted" style={{ fontWeight: 600, flex: 'none' }}>{totalSets > 0 ? doneSets + '/' + totalSets + ' séries · ' : ''}{st.burn.done > 0 ? st.burn.done + ' de ≈' + st.burn.plan : '≈ ' + st.burn.plan} kcal</div>}
        </div>
        {entries.length > 0 && <div style={{ display: 'flex', gap: 4 }}>
          {entries.map((x, k) => {
            const full = entryDone(x), part = entryProgress(x);
            const bg = k === i ? 'var(--blue)' : full ? 'var(--ink)' : part ? '#9DBBF5' : '#D8DBD2';
            return <button key={x.id} onClick={() => { setCur(k); st.setRestEnd(null); }} aria-label={'Ir para o item ' + (k + 1)} style={{ flex: 1, height: 24, border: 0, padding: 0, background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
              <span style={{ display: 'block', width: '100%', height: 6, borderRadius: 3, background: bg }} />
            </button>;
          })}
        </div>}
      </div>

      {entries.length === 0 && (
        <div className="card">
          <h2 className="h" style={{ fontSize: 26, fontWeight: 800 }}>{workout.mode === 'livre' ? 'Treino livre' : 'Nada planejado hoje'}</h2>
          <div className="small" style={{ fontSize: 14 }}>Escolha o exercício que vai fazer agora. O app diz a carga, as repetições e o descanso, e sugere o próximo.</div>
          <button className="btn dark" onClick={() => st.setSheet('lib')}>Escolher exercício</button>
        </div>
      )}

      {warmUi}{blockUi}{cardioUi}

      {entries.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
          <button className="ghost white" style={{ height: 52, color: i > 0 ? 'var(--ink)' : '#A9ADA6' }} onClick={() => { if (i > 0) { setCur(i - 1); st.setRestEnd(null); } }}>Anterior</button>
          <button className="btn" style={{ background: e && entryDone(e) ? 'var(--lime)' : 'var(--dark)', color: e && entryDone(e) ? 'var(--ink)' : '#fff' }} onClick={goNext}>
            {i < entries.length - 1 ? 'Próximo' : 'Finalizar treino'}<IArrow size={18} />
          </button>
        </div>
      )}

      <div className="card" style={{ gap: 10 }}>
        <div className="lbl">Mudar o treino de hoje</div>
        <div className="grid2">
          <button className="ghost" onClick={() => st.setSheet('lib')}>+ Exercício</button>
          <button className="ghost" onClick={async () => {
            const arr = entries.concat([{ id: 'c' + Date.now(), kind: 'cardio', ck: 'free', machine: 'esteira', dur: 10, label: 'Esteira', done: false }]);
            await save(arr); setCur(arr.length - 1); st.say('Cardio de 10 min adicionado');
          }}>+ Cardio</button>
        </div>
        <button className="ghost" onClick={() => st.setSheet('day')}>Trocar o treino do dia</button>
        <div className="tiny muted">Aparelho ocupado? Use o Trocar do próprio exercício.</div>
      </div>

      {entries.length > 0 && <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 6 }}>
        <button className="ghost outline" onClick={finish}>Encerrar o treino por aqui</button>
        <div className="tiny muted" style={{ textAlign: 'center' }}>Cansou ou acabou o tempo? Conta o que você já fez.</div>
      </div>}
    </>
  );
}

function NextSuggestion() {
  const st = useStore();
  const { workout } = st;
  const used = workout.entries.filter((x): x is BlockEntry => x.kind === 'block' && x.lib !== undefined).map(x => x.lib!);
  const last = workout.entries[workout.entries.length - 1] as BlockEntry;
  const g = LIB[last.lib!].g;
  const comp: Record<string, string> = { Peito: 'Tríceps', Costas: 'Bíceps', Ombro: 'Tríceps', 'Bíceps': 'Costas', 'Tríceps': 'Peito', Pernas: 'Glúteos', 'Glúteos': 'Pernas', Panturrilha: 'Abdômen', 'Abdômen': 'Mobilidade', Mobilidade: 'Abdômen' };
  const same = used.filter(li => LIB[li].g === g).length;
  const tryG = same < 2 ? [g, comp[g]] : [comp[g], g];
  let pick = -1;
  for (const gg of tryG) { pick = LIB.findIndex((x, k) => x.g === gg && !used.includes(k) && !x.cardio && x.req.every(r => st.eq[r])); if (pick >= 0) break; }
  if (pick < 0) return null;
  const p = LIB[pick];
  return (
    <div className="card" style={{ flexDirection: 'row', alignItems: 'center', border: '2px dashed #C9CCC4' }}>
      <div style={{ flex: 1 }}>
        <div className="lbl">Sugestão para o próximo</div>
        <div style={{ fontWeight: 700, fontSize: 16, marginTop: 2 }}>{p.n}</div>
        <div className="small muted">{(p.g === g ? 'Mais um de ' + g.toLowerCase() : 'Combina com ' + g.toLowerCase())} · 3× {p.reps} · {loadTxt(p, currentLoad(p, st.loads.get(p.n), st.w))}</div>
      </div>
      <button className="chip on" onClick={async () => {
        const arr = workout.entries.concat([libEntry(pick, workout.mode !== 'livre', 'l' + Date.now())]);
        await st.saveWorkout({ ...workout, entries: arr }); st.setCur(arr.length - 1); st.setRestEnd(null);
      }}>Fazer</button>
    </div>
  );
}

function Summary() {
  const st = useStore();
  const { workout } = st;
  const sets = workout.entries.reduce((a, x) => a + (x.kind === 'block' ? x.done.filter(Boolean).length : 0), 0);
  const exN = workout.entries.filter(x => x.kind === 'block' && x.done.some(Boolean)).length;
  const cardioMin = Math.round(workout.entries.reduce((a, x) => a + (x.kind === 'cardio' && x.done ? (x.sec || 0) : 0), 0) / 60);
  const cardioN = workout.entries.filter(x => x.kind === 'cardio' && x.done).length;
  const total = workout.entries.length;
  const doneAll = workout.entries.filter(entryDone).length;
  const title = doneAll === 0 ? 'Treino encerrado' : doneAll >= total ? 'Dia completo!' : doneAll >= total / 2 ? 'Mais da metade feita.' : 'Fez um pouco. Conta!';
  return (
    <>
      <div style={{ paddingTop: 8 }}>
        <div className="lbl">Treino encerrado</div>
        <h1 className="h" style={{ fontSize: 32, fontWeight: 800, marginTop: 4 }}>{title}</h1>
      </div>
      <div className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 8 }}>
        {[['Exercícios', exN], ['Séries', sets], ['Cardio', cardioMin ? cardioMin + ' min' : cardioN ? cardioN + ' feito' + (cardioN > 1 ? 's' : '') : '—'], ['Gasto estimado', '≈ ' + st.burn.done + ' kcal']].map(([l, v]) => (
          <div key={l as string} style={{ background: 'var(--bg)', borderRadius: 14, padding: 12 }}>
            <div className="tiny muted" style={{ fontWeight: 600 }}>{l}</div>
            <div className="h" style={{ fontSize: 26, fontWeight: 800 }}>{v}</div>
          </div>
        ))}
      </div>
      <div className="card small">As cargas da semana que vem já foram calculadas pelas suas respostas. Semana {st.w + 2 <= 12 ? st.w + 2 : 12}: séries de {REPS[Math.min(11, st.w + 1)]}.</div>
      <div className="grid2">
        <button className="ghost white" onClick={() => st.saveWorkout({ ...workout, finished: false })}>Continuar treinando</button>
        <button className="btn dark" style={{ height: 48, fontSize: 14 }} onClick={() => st.setTab('hoje')}>Voltar ao início</button>
      </div>
    </>
  );
}

