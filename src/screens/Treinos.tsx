import { useState } from 'react';
import { useStore } from '../store';
import { db, del } from '../db';
import { DEFAULT_WEEK, EQUIP, HIIT, LIB, REPS, SNAME, WARM, etapa, hiitRounds, run, session, type Group, type SessionKey } from '../domain/plan';
import { haveEq, resolveEx } from '../domain/workout';
import { DIAS_LONGO } from '../domain/dates';
import { REST_OPTS, fromSession, libIndex, newItem, routineSummary, type Routine, type RoutineItem } from '../domain/routines';
import { IClose, ISearch } from '../ui/Icons';

const TYPE_NAME = { meta: 'Normal', bi: 'Bi-set', drop: 'Drop-set', pir: 'Pirâmide', warm: 'Aquecimento' } as const;
const TYPE_BG = { meta: '#ECEEE7', bi: '#E6EDFD', drop: '#FFE9C7', pir: '#E9F8C2', warm: '#E9F8C2' } as const;
const restTxt = (s: number) => (s < 60 ? s + ' s' : s % 60 ? Math.floor(s / 60) + ' min ' + (s % 60) + ' s' : s / 60 + ' min');
const eqName = (k: string) => (EQUIP.find(e => e[0] === k) || [k, k])[1].toLowerCase();

/** Ajustes → Treinos: o plano de 12 semanas (só para ver) e os treinos que você monta. */
export function TreinosPage() {
  const [tab, setTab] = useState<'plano' | 'meus'>('plano');
  const [editing, setEditing] = useState<Routine | null>(null);
  if (editing) return <RoutineEditor r={editing} onClose={() => setEditing(null)} />;
  return (
    <>
      <div className="seg">
        <button className={tab === 'plano' ? 'on' : ''} onClick={() => setTab('plano')}>Plano de 12 semanas</button>
        <button className={tab === 'meus' ? 'on' : ''} onClick={() => setTab('meus')}>Meus treinos</button>
      </div>
      {tab === 'plano' ? <PlanView onCopy={r => { setTab('meus'); setEditing(r); }} /> : <MyRoutines onEdit={setEditing} />}
    </>
  );
}

// ================= plano (só leitura) =================
type View = 'A' | 'B' | 'D' | 'C' | 'R';
function PlanView({ onCopy }: { onCopy: (r: Routine) => void }) {
  const st = useStore();
  const [w, setW] = useState(() => Math.max(0, Math.min(11, st.w)));
  const [v, setV] = useState<View>('A');
  const sched = DEFAULT_WEEK.map((ss, i) => [DIAS_LONGO[i].slice(0, 3), ss] as const).filter(([, ss]) => ss.length);
  return (
    <>
      <div className="card" style={{ gap: 10 }}>
        <div className="lbl">Semana</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 6 }}>
          {Array.from({ length: 12 }, (_, k) => (
            <button key={k} onClick={() => setW(k)} aria-pressed={w === k} aria-label={'Semana ' + (k + 1)}
              style={{ height: 44, borderRadius: 12, cursor: 'pointer', font: '700 15px Inter, sans-serif', border: k === st.w && w !== k ? '2px solid var(--blue)' : 0, background: w === k ? 'var(--dark)' : 'var(--bg)', color: w === k ? '#fff' : 'var(--ink)' }}>{k + 1}</button>
          ))}
        </div>
        <div className="small"><strong>Semana {w + 1}</strong> · etapa {etapa(w)} · musculação com {REPS[w]} repetições{w === st.w ? ' · é a semana atual' : ''}</div>
        <div className="tiny muted">{sched.map(([d, ss]) => d + ' ' + ss.map(k => SNAME[k].split(' · ')[0].replace('Treino ', '')).join(' + ')).join(' · ')}</div>
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', flex: 'none' }}>
        {([['A', 'Treino A'], ['B', 'Treino B'], ['D', 'Treino D'], ['C', 'Abdominal'], ['R', 'Corridas']] as [View, string][]).map(([id, l]) => (
          <button key={id} className={'chip' + (v === id ? ' on' : '')} style={{ height: 40, fontSize: 13, flex: 'none' }} onClick={() => setV(id)}>{l}</button>
        ))}
      </div>

      {(v === 'A' || v === 'B' || v === 'D') && <StrengthView k={v} w={w} onCopy={onCopy} />}
      {v === 'C' && <div className="card" style={{ gap: 8 }}>
        <div className="h" style={{ fontSize: 20, fontWeight: 800 }}>{SNAME.C}</div>
        <div className="small">{hiitRounds(w)} rodadas: 20 s de exercício e 10 s de pausa, 2× cada exercício por rodada.</div>
        {HIIT.map((h, k) => <div key={h} className="row" style={k ? undefined : { borderTop: 0 }}><span>{k + 1}. {h}</span></div>)}
      </div>}
      {v === 'R' && (['R1', 'R2', 'R3'] as const).map(k => {
        const r = run(k, w);
        return (
          <div key={k} className="card" style={{ gap: 6 }}>
            <div className="lbl">{SNAME[k]}</div>
            <div style={{ fontWeight: 800, fontSize: 17 }}>{r.name}</div>
            <div className="small">{r.structure}</div>
          </div>
        );
      })}
      <div className="tiny muted" style={{ textAlign: 'center' }}>O plano é só para ver. Para mudar, monte um treino seu (pode partir de um destes) ou me peça um plano novo.</div>
    </>
  );
}

function StrengthView({ k, w, onCopy }: { k: 'A' | 'B' | 'D'; w: number; onCopy: (r: Routine) => void }) {
  const st = useStore();
  const blocks = session(k, w);
  let n = 0;
  return (
    <div className="card" style={{ gap: 0 }}>
      <div className="h" style={{ fontSize: 20, fontWeight: 800, paddingBottom: 6 }}>{SNAME[k as SessionKey]}</div>
      {blocks.map((b, bi) => {
        if (b.t === 'warm') {
          const wm = WARM[b.warm!];
          return <div key={bi} className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 2 }}>
            <span style={{ fontWeight: 700 }}>Aquecimento</span><span className="tiny muted">{wm.name}. {wm.note}</span>
          </div>;
        }
        n++;
        return (
          <div key={bi} className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 24, height: 24, borderRadius: 8, background: 'var(--dark)', color: '#fff', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>{n}</span>
              <span className="pill" style={{ background: TYPE_BG[b.t], fontWeight: 600, fontSize: 12 }}>{TYPE_NAME[b.t]}</span>
              <span className="tiny muted" style={{ marginLeft: 'auto' }}>3 × {REPS[w]} · descanso {restTxt(b.rest)}</span>
            </div>
            {b.ex.map(key => {
              const x = resolveEx(key, st.eq);
              return <div key={key} style={{ paddingLeft: 32 }}>
                <div style={{ fontWeight: 600, fontSize: 15 }}>{x.n}</div>
                {x.swapped && <div className="tiny" style={{ color: 'var(--blue-d)' }}>No lugar de {x.original} (falta {x.missing?.map(eqName).join(' e ')})</div>}
              </div>;
            })}
          </div>
        );
      })}
      <button className="ghost" style={{ marginTop: 10 }} onClick={() => onCopy({ id: 'r' + Date.now(), name: 'Meu treino ' + k, items: fromSession(k, w, st.eq), updatedAt: 0 })}>Copiar para Meus treinos e editar</button>
    </div>
  );
}

// ================= meus treinos =================
function MyRoutines({ onEdit }: { onEdit: (r: Routine) => void }) {
  const st = useStore();
  const fresh = () => onEdit({ id: 'r' + Date.now(), name: '', items: [], updatedAt: 0 });
  return (
    <>
      {st.routines.length === 0
        ? <div className="card" style={{ gap: 8 }}>
          <div style={{ fontWeight: 700, fontSize: 16 }}>Nenhum treino seu ainda</div>
          <div className="small muted">Monte um treino com os exercícios da biblioteca, escolhendo séries, repetições e descanso. Ele aparece em "Trocar o treino do dia" e não muda o plano de 12 semanas.</div>
        </div>
        : <div className="card" style={{ gap: 0 }}>
          {st.routines.map((r, k) => (
            <div key={r.id} className="row" style={{ gap: 10, alignItems: 'center', borderTop: k ? undefined : 0 }}>
              <button onClick={() => onEdit(r)} style={{ flex: 1, minWidth: 0, border: 0, background: 'none', textAlign: 'left', padding: 0, cursor: 'pointer', font: 'inherit', color: 'inherit' }}>
                <div style={{ fontWeight: 700, fontSize: 16 }}>{r.name}</div>
                <div className="tiny muted">{routineSummary(r)} · toque para editar</div>
              </button>
              <button className="chip on" style={{ height: 40, fontSize: 13, flex: 'none' }} onClick={async () => { await st.startRoutine(r); st.setSheet(null); st.setTab('treino'); }}>Fazer hoje</button>
            </div>
          ))}
        </div>}
      <button className="btn dark" onClick={fresh}>+ Novo treino</button>
      <div className="tiny muted" style={{ textAlign: 'center' }}>Dica: em "Plano de 12 semanas" dá para copiar o treino A, B ou D e mudar a partir dele.</div>
    </>
  );
}

const GROUPS: ('Todos' | Group)[] = ['Todos', 'Pernas', 'Glúteos', 'Peito', 'Costas', 'Ombro', 'Bíceps', 'Tríceps', 'Panturrilha', 'Abdômen', 'Mobilidade', 'Cardio'];
const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function RoutineEditor({ r, onClose }: { r: Routine; onClose: () => void }) {
  const st = useStore();
  const isNew = !st.routines.some(x => x.id === r.id);
  const [name, setName] = useState(r.name);
  const [items, setItems] = useState<RoutineItem[]>(r.items);
  const [picking, setPicking] = useState(false);
  const set = (i: number, p: Partial<RoutineItem>) => setItems(items.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const move = (i: number, d: number) => { const a = items.slice(); const [x] = a.splice(i, 1); a.splice(i + d, 0, x); setItems(a); };

  const save = async () => {
    const nm = name.trim();
    if (!nm) { st.say('Dê um nome ao treino'); return; }
    if (!items.length) { st.say('Adicione pelo menos um exercício'); return; }
    await db.routines.put({ id: r.id, name: nm, items, updatedAt: Date.now() });
    st.say('Treino salvo: ' + nm);
    onClose();
  };
  const remove = async () => {
    if (!confirm('Apagar o treino "' + r.name + '"?')) return;
    await del('routines', r.id);
    st.say('Treino apagado');
    onClose();
  };

  if (picking) return <ExercisePicker onPick={li => { setItems(items.concat([newItem(li)])); setPicking(false); }} onCancel={() => setPicking(false)} />;

  return (
    <>
      <div className="card" style={{ gap: 8 }}>
        <label htmlFor="rname" className="lbl">Nome do treino</label>
        <input id="rname" className="field" value={name} placeholder="Ex.: Superiores leve" onChange={e => setName(e.target.value)} />
      </div>
      <div className="card" style={{ gap: 0 }}>
        <div className="lbl" style={{ paddingBottom: 6 }}>Exercícios</div>
        {items.length === 0 && <div className="small muted" style={{ padding: '8px 0' }}>Nenhum ainda. Toque em "+ Exercício".</div>}
        {items.map((it, i) => {
          const x = LIB[libIndex(it.n)], cardio = !!x?.cardio, ok = !x || haveEq(x.req, st.eq);
          return (
            <div key={i} className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8, borderTop: i ? undefined : 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{i + 1}. {it.n}</div>
                  <div className="tiny muted">{x?.g || 'não está mais na biblioteca'}{ok ? '' : ' · falta ' + x.req.filter(q => !st.eq[q]).map(eqName).join(' e ')}</div>
                </div>
                <button className="x" aria-label={'Subir ' + it.n} disabled={i === 0} onClick={() => move(i, -1)} style={{ opacity: i === 0 ? 0.3 : 1 }}>↑</button>
                <button className="x" aria-label={'Descer ' + it.n} disabled={i === items.length - 1} onClick={() => move(i, 1)} style={{ opacity: i === items.length - 1 ? 0.3 : 1 }}>↓</button>
                <button className="x" aria-label={'Tirar ' + it.n} onClick={() => setItems(items.filter((_, k) => k !== i))}><IClose size={14} /></button>
              </div>
              {cardio
                ? <label style={{ display: 'flex', alignItems: 'center', gap: 8 }} className="small">
                  <span>Duração</span>
                  <input className="field" inputMode="numeric" value={String(it.reps)} onChange={e => set(i, { reps: e.target.value.replace(/\D/g, '') })} style={{ width: 70, height: 40 }} />
                  <span className="muted">min</span>
                </label>
                : <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }} role="group" aria-label="Séries">
                    <button className="chip" style={{ width: 36, height: 36, padding: 0 }} aria-label="Menos uma série" onClick={() => set(i, { sets: Math.max(1, it.sets - 1) })}>−</button>
                    <span style={{ minWidth: 62, textAlign: 'center', fontWeight: 700, fontSize: 14 }}>{it.sets} {it.sets === 1 ? 'série' : 'séries'}</span>
                    <button className="chip" style={{ width: 36, height: 36, padding: 0 }} aria-label="Mais uma série" onClick={() => set(i, { sets: Math.min(6, it.sets + 1) })}>+</button>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 4 }} className="small">
                    <span className="sr">Repetições</span>
                    × <input className="field" value={String(it.reps)} onChange={e => { const t = e.target.value; set(i, { reps: /^\d+$/.test(t) ? parseInt(t, 10) : t }); }} style={{ width: 64, height: 36, padding: '0 8px' }} />
                    <span className="muted">reps</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 4 }} className="small">
                    <span className="muted">descanso</span>
                    <select className="field" value={it.rest} onChange={e => set(i, { rest: Number(e.target.value) })} style={{ width: 92, height: 36, padding: '0 6px' }}>
                      {REST_OPTS.map(s => <option key={s} value={s}>{s <= 90 ? s + ' s' : s / 60 + ' min'}</option>)}
                    </select>
                  </label>
                </div>}
            </div>
          );
        })}
        <button className="ghost" style={{ marginTop: 10 }} onClick={() => setPicking(true)}>+ Exercício</button>
      </div>
      <div className="tiny muted">Repetições podem ser um número (12) ou um texto ("30 s", "até a falha"). A carga o app sugere e ajusta como no plano.</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
        <button className="ghost white" style={{ height: 52 }} onClick={onClose}>Cancelar</button>
        <button className="btn dark" onClick={save}>Salvar treino</button>
      </div>
      {!isNew && <button className="ghost outline" style={{ color: '#B3261E' }} onClick={remove}>Apagar este treino</button>}
    </>
  );
}

function ExercisePicker({ onPick, onCancel }: { onPick: (li: number) => void; onCancel: () => void }) {
  const st = useStore();
  const [q, setQ] = useState('');
  const [g, setG] = useState<string>('Todos');
  const list = LIB.map((x, i) => ({ x, i })).filter(o => (g === 'Todos' || o.x.g === g) && (!q.trim() || norm(o.x.n + ' ' + o.x.g).includes(norm(q.trim()))));
  return (
    <>
      <div className="card" style={{ gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="lbl">Escolha o exercício</div>
          <button className="chip" style={{ height: 36, fontSize: 13 }} onClick={onCancel}>Voltar</button>
        </div>
        <div style={{ position: 'relative' }}>
          <span style={{ position: 'absolute', left: 12, top: 14, color: '#8A8F88' }}><ISearch size={18} /></span>
          <input className="field" aria-label="Buscar exercício" placeholder="Buscar" value={q} onChange={e => setQ(e.target.value)} style={{ paddingLeft: 38 }} />
        </div>
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto' }}>
          {GROUPS.map(x => <button key={x} className={'chip' + (g === x ? ' on' : '')} style={{ height: 36, fontSize: 13, flex: 'none' }} onClick={() => setG(x)}>{x}</button>)}
        </div>
      </div>
      <div className="card" style={{ gap: 0 }}>
        {list.map(({ x, i }, k) => {
          const ok = haveEq(x.req, st.eq);
          return (
            <button key={i} className="row" onClick={() => onPick(i)} style={{ border: 0, borderTop: k ? '1px solid var(--line)' : 0, background: 'none', cursor: 'pointer', textAlign: 'left', font: 'inherit', color: 'inherit', alignItems: 'center' }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 600 }}>{x.n}</span>
                <span className="tiny muted">{x.g}{ok ? '' : ' · falta ' + x.req.filter(r => !st.eq[r]).map(eqName).join(' e ')}</span>
              </span>
              <span className="chip" style={{ height: 32, fontSize: 12, display: 'flex', alignItems: 'center' }}>+ Pôr</span>
            </button>
          );
        })}
        {list.length === 0 && <div className="small muted" style={{ padding: '8px 0' }}>Nada encontrado. Se faltar um exercício, me peça que eu incluo na biblioteca.</div>}
      </div>
    </>
  );
}
