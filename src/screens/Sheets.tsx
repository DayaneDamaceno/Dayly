import { useRef, useState, type ReactNode } from 'react';
import { useStore } from '../store';
import { EQUIP, LIB, SNAME, type Group } from '../domain/plan';
import { loadTxt } from '../domain/progression';
import { currentLoad, haveEq, libEntry, weekSwaps, type BlockEntry } from '../domain/workout';
import { DIAS_LONGO, shortDate } from '../domain/dates';
import { weekIndex } from '../domain/schedule';
import { del, exportAll, importAll } from '../db';
import { clearErrors, isStandalone, persistStorage, readErrors } from '../device';
import { TreinosPage } from './Treinos';
import { routineSummary } from '../domain/routines';
import { IBell, ICal, IChevron, IClose, ICloud, IComida, IData, ISearch, IShare, ITarget, ITrash, ITreino } from '../ui/Icons';
import { useSync } from '../sync';
import { MyFoodForm } from './Comida';
import Backup from './Backup';
import Lembretes from './Lembretes';

const pl = (n: number, s: string, p: string) => n + ' ' + (n === 1 ? s : p);

export function SheetFrame({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  const st = useStore();
  const close = () => { st.setSheet(null); st.setSwapTarget(null); };
  return (
    <div className="overlay" onClick={close}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="grab" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flex: 'none' }}>
          <div>
            <h2 className="h" style={{ fontSize: 22, fontWeight: 800 }}>{title}</h2>
            {sub && <div className="small muted" style={{ marginTop: 2 }}>{sub}</div>}
          </div>
          <button className="x" aria-label="Fechar" onClick={close}><IClose size={18} /></button>
        </div>
        <div className="body">{children}</div>
      </div>
    </div>
  );
}

export function DaySheet() {
  const st = useStore();
  const planned = st.todaySessions.map(k => SNAME[k]).join(' + ') || 'folga';
  const hasCardio = st.todaySessions.some(k => k[0] === 'R' || k === 'C');
  const opts: { id: 'leve' | 'livre' | 'cardio' | 'plano'; title: string; desc: string }[] = [
    { id: 'leve', title: 'Treino leve (cólica, cansaço, indisposição)', desc: 'Caminhada leve de 20 min + 3 exercícios de mobilidade que aliviam lombar e barriga. ~30 min.' },
    { id: 'livre', title: 'Treino livre', desc: 'Você escolhe o exercício na hora; o app diz carga, repetições e sugere o próximo.' },
    ...(hasCardio && st.todaySessions.some(k => k.length === 1 && k !== 'C') ? [{ id: 'cardio' as const, title: 'Só o cardio de hoje', desc: 'Pula a musculação e faz só a corrida/abdominal.' }] : []),
    ...(st.todaySessions.length ? [{ id: 'plano' as const, title: 'Voltar ao planejado', desc: planned }] : [])
  ];
  return (
    <SheetFrame title="O que dá pra fazer hoje?" sub="Qualquer coisa conta na sua semana.">
      {opts.map(o => (
        <button key={o.id} onClick={async () => { await st.setMode(o.id); st.setSheet(o.id === 'livre' ? 'lib' : null); st.setTab('treino'); }}
          style={{ textAlign: 'left', border: '2px solid ' + (st.workout.mode === o.id ? 'var(--blue)' : 'var(--line)'), background: '#fff', borderRadius: 16, padding: 14, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 3, flex: 'none' }}>
          <span style={{ fontWeight: 700, fontSize: 16 }}>{o.title}</span>
          <span className="small muted">{o.desc}</span>
        </button>
      ))}
      {st.routines.length > 0 && <>
        <div className="lbl" style={{ paddingTop: 6, flex: 'none' }}>Meus treinos</div>
        {st.routines.map(r => (
          <button key={r.id} onClick={async () => { await st.startRoutine(r); st.setSheet(null); st.setTab('treino'); }}
            style={{ textAlign: 'left', border: '2px solid ' + (st.workout.mode === 'meu' && st.workout.title === r.name ? 'var(--blue)' : 'var(--line)'), background: '#fff', borderRadius: 16, padding: 14, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 3, flex: 'none' }}>
            <span style={{ fontWeight: 700, fontSize: 16 }}>{r.name}</span>
            <span className="small muted">{routineSummary(r)}</span>
          </button>
        ))}
      </>}
    </SheetFrame>
  );
}

const GROUPS: ('Todos' | Group)[] = ['Todos', 'Pernas', 'Glúteos', 'Peito', 'Costas', 'Ombro', 'Bíceps', 'Tríceps', 'Panturrilha', 'Abdômen', 'Mobilidade', 'Cardio'];
const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function LibSheet({ swap }: { swap: boolean }) {
  const st = useStore();
  const target = swap ? st.swapTarget : null;
  const [q, setQ] = useState('');
  const [g, setG] = useState<string>(target ? target.g : 'Todos');
  const [sel, setSel] = useState<number | null>(null);
  const eq = st.eq;
  const { workout } = st;

  const items = LIB.map((x, i) => ({ x, i })).filter(o =>
    (g === 'Todos' || o.x.g === g) && (!q.trim() || norm(o.x.n + ' ' + o.x.g).includes(norm(q.trim()))) && !(swap && (o.x.cardio || o.x.n === target?.name)));

  const add = async (li: number) => {
    const x = LIB[li];
    if (swap && target) {
      const ci = Math.min(st.cur, workout.entries.length - 1);
      const e = workout.entries[ci] as BlockEntry;
      const arr = workout.entries.slice();
      arr[ci] = { ...e, over: { ...e.over, [target.idx]: li } };
      const prev = workout;
      await st.saveWorkout({ ...workout, entries: arr });
      st.setSheet(null); st.setSwapTarget(null);
      st.say('Trocado por ' + x.n.toLowerCase(), () => st.saveWorkout(prev));
      return;
    }
    const entry = x.cardio
      ? { id: 'c' + Date.now(), kind: 'cardio' as const, ck: 'free' as const, machine: x.cardio, dur: 10, label: x.n, done: false }
      : libEntry(li, workout.mode !== 'livre', 'l' + Date.now());
    const arr = workout.entries.concat([entry]);
    await st.saveWorkout({ ...workout, entries: arr, finished: false });
    st.setCur(arr.length - 1); st.setRestEnd(null); st.setSheet(null); st.setTab('treino');
    st.say('Adicionado ao treino: ' + x.n.toLowerCase());
  };

  if (sel !== null) {
    const x = LIB[sel];
    const ok = haveEq(x.req, eq);
    const kg = currentLoad(x, st.loads.get(x.n), st.w);
    return (
      <SheetFrame title="Exercício" sub="O app já calcula pra você">
        <div className="h" style={{ fontWeight: 800, fontSize: 20 }}>{x.n}</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span className="pill" style={{ background: 'var(--bg)', fontWeight: 600 }}>{x.g}</span>
          <span className="pill" style={{ background: 'var(--bg)', fontWeight: 600 }}>{x.req.map(r => (EQUIP.find(q2 => q2[0] === r) || [r, r])[1]).join(' + ') || 'sem aparelho'}</span>
        </div>
        <div style={{ background: 'var(--lime)', borderRadius: 14, padding: '12px 14px' }}>
          <div className="tiny" style={{ fontWeight: 700, color: '#3A4416' }}>FAÇA ASSIM</div>
          <div style={{ fontSize: 18, fontWeight: 800, marginTop: 2 }}>{x.cardio ? '10 min em ritmo leve' : '3 × ' + x.reps + ' · ' + loadTxt(x, kg) + ' · descanso ' + x.rest + ' s'}</div>
          <div className="small" style={{ color: '#2E3512', marginTop: 4 }}>{x.cardio ? 'Entra no treino de hoje.' : ok ? 'Carga inicial sugerida; depois o app ajusta pela sua resposta.' : 'Atenção: esse aparelho não está marcado na sua academia.'}</div>
        </div>
        <div className="small" style={{ fontSize: 14 }}>{x.cue}</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
          <button className="ghost" style={{ height: 52 }} onClick={() => setSel(null)}>Voltar</button>
          <button className="btn dark" onClick={() => add(sel)}>{swap ? 'Usar este' : 'Adicionar ao treino'}</button>
        </div>
      </SheetFrame>
    );
  }

  return (
    <SheetFrame title={swap ? 'Trocar por um equivalente' : 'Todos os exercícios'} sub={swap ? 'Mesmo músculo, com o que tem na academia' : 'Busque ou filtre por músculo'}>
      <div style={{ position: 'relative', flex: 'none' }}>
        <label htmlFor="libq" className="sr">Buscar exercício</label>
        <input id="libq" type="search" className="field" placeholder="Buscar: rosca, búlgaro, supino…" value={q} onChange={e => setQ(e.target.value)} style={{ paddingLeft: 40 }} />
        <span style={{ position: 'absolute', left: 14, top: 15, color: 'var(--muted)' }}><ISearch size={18} /></span>
      </div>
      <div className="scroll" style={{ display: 'flex', gap: 6, flex: 'none', margin: '0 -18px', padding: '0 18px' }}>
        {GROUPS.map(gg => <button key={gg} className={'chip' + (g === gg ? ' on' : '')} style={{ height: 38, fontSize: 13 }} onClick={() => setG(gg)}>{gg}</button>)}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {items.map(({ x, i }) => {
          const ok = haveEq(x.req, eq);
          const kg = currentLoad(x, st.loads.get(x.n), st.w);
          return (
            <button key={i} onClick={() => setSel(i)} style={{ border: 0, borderBottom: '1px solid var(--line)', background: '#fff', textAlign: 'left', padding: '10px 2px', minHeight: 56, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, cursor: 'pointer', flex: 'none' }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontWeight: 700, fontSize: 15, color: ok ? 'var(--ink)' : '#8A8F88' }}>{x.n}</span>
                <span className="tiny muted">{x.g}{ok ? '' : ' · não tem na academia'}</span>
              </span>
              <span className="tiny" style={{ fontWeight: 600, color: 'var(--blue-d)', flex: 'none' }}>{x.cardio ? 'cardio' : '3× ' + String(x.reps).split(' ')[0] + (kg > 0 ? ' · ' + String(kg).replace('.', ',') + ' kg' : '')}</span>
            </button>
          );
        })}
        {items.length === 0 && <div className="small muted" style={{ padding: '8px 0' }}>Nada encontrado.</div>}
      </div>
    </SheetFrame>
  );
}

type Sec = 'conta' | 'lembretes' | 'plano' | 'treinos' | 'metas' | 'academia' | 'alimentos' | 'dados';

export function CfgSheet() {
  const st = useStore();
  const { settings } = st;
  const swapsN = weekSwaps(st.eq, st.w);
  const swapsTxt = swapsN ? pl(swapsN, 'exercício', 'exercícios') + ' da semana ' + (st.w + 1) + (swapsN > 1 ? ' são trocados' : ' é trocado') + ' por falta de aparelho.' : 'Todos os exercícios da semana ' + (st.w + 1) + ' dão para fazer aqui.';
  const [errs, setErrs] = useState(readErrors());
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const wi = weekIndex(settings.planStart, st.today);

  const doExport = async () => {
    const data = await exportAll();
    const name = 'dayly-backup-' + st.today + '.json';
    const file = new File([JSON.stringify(data)], name, { type: 'application/json' });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    try {
      if (nav.canShare && nav.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
    } catch (e) { if ((e as Error).name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const doImport = async (f: File) => {
    try {
      await importAll(JSON.parse(await f.text()));
      st.say('Backup restaurado');
    } catch (e) { st.say('Não deu para restaurar: ' + (e as Error).message); }
  };

  const sync = useSync();
  const [sec, setSec] = useState<Sec | null>(null);
  const pushOn = !!localStorage.getItem('push-on');
  const nEq = EQUIP.filter(([k]) => settings.equip[k]).length;
  const items: { id: Sec; title: string; sub: string; icon: ReactNode; bg: string }[] = [
    { id: 'conta', title: 'Backup na nuvem', sub: sync.session ? 'Ligado: seus dados têm cópia na nuvem' : 'Desligado', icon: <ICloud />, bg: '#E6EDFD' },
    { id: 'lembretes', title: 'Lembretes', sub: pushOn ? 'Ligados' + (settings.remind.train ? ' · treino às ' + settings.remind.trainHour + 'h' : '') : 'Desligados', icon: <IBell />, bg: '#FFE9C7' },
    { id: 'plano', title: 'Plano de treino', sub: (wi === null ? 'Começa em ' + shortDate(settings.planStart) : 'Semana ' + (wi + 1) + ' de 12') + ' · pesar ' + DIAS_LONGO[settings.weighDay].toLowerCase(), icon: <ICal />, bg: '#E9F8C2' },
    { id: 'treinos', title: 'Treinos', sub: 'Plano de 12 semanas' + (st.routines.length ? ' · ' + pl(st.routines.length, 'treino seu', 'treinos seus') : ' · monte os seus'), icon: <ITreino />, bg: '#E9F8C2' },
    { id: 'metas', title: 'Metas do dia', sub: (st.kcal || !settings.kcalAuto ? st.goals.kcal.toLocaleString('pt-BR') + ' kcal · ' : 'Preencha altura e idade · ') + st.goals.p + ' g de proteína · ' + (st.goals.water / 1000).toFixed(1).replace('.', ',') + ' L de água', icon: <ITarget />, bg: '#FCE8EE' },
    { id: 'academia', title: 'Academia e aparelhos', sub: settings.gym === 'grande' ? 'Academia grande · todos os aparelhos' : 'Prédio · ' + pl(nEq, 'aparelho', 'aparelhos'), icon: <ITreino />, bg: '#E6EDFD' },
    { id: 'alimentos', title: 'Meus alimentos', sub: st.myFoods.length ? pl(st.myFoods.length, 'cadastrado', 'cadastrados') + ' pelo rótulo' : 'Cadastre os que você mais usa', icon: <IComida />, bg: '#E9F8C2' },
    { id: 'dados', title: 'Seus dados', sub: 'Exportar, restaurar e diagnóstico', icon: <IData />, bg: 'var(--bg)' }
  ];
  const cur = items.find(x => x.id === sec);
  const close = () => { st.setSheet(null); setSec(null); };

  return (
    <div className="page" role="dialog" aria-modal="true" aria-label={cur ? cur.title : 'Ajustes'}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 48 }}>
        {cur ? <button onClick={() => setSec(null)} style={{ border: 0, background: 'none', cursor: 'pointer', font: '600 16px Inter, sans-serif', color: 'var(--blue-d)', display: 'flex', alignItems: 'center', gap: 2, padding: '0 8px 0 0', minHeight: 44 }}><IChevron left size={20} />Ajustes</button> : <span />}
        <span style={{ flex: 1 }} />
        <button className="x" aria-label="Fechar" onClick={close} style={{ background: '#fff' }}><IClose size={18} /></button>
      </div>
      <h1 className="h" style={{ fontSize: 30, fontWeight: 800 }}>{cur ? cur.title : 'Ajustes'}</h1>

      {!cur && (
        <div className="card" style={{ padding: '4px 16px', gap: 0 }}>
          {items.map((x, k) => (
            <button key={x.id} onClick={() => setSec(x.id)} style={{ border: 0, borderTop: k ? '1px solid var(--line)' : 0, background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', textAlign: 'left', font: 'inherit', color: 'inherit', minHeight: 64 }}>
              <span style={{ width: 40, height: 40, borderRadius: 12, background: x.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>{x.icon}</span>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontWeight: 700, fontSize: 15 }}>{x.title}</span>
                <span className="tiny muted" style={{ lineHeight: 1.35 }}>{x.sub}</span>
              </span>
              <IChevron size={18} stroke="#A9ADA6" />
            </button>
          ))}
        </div>
      )}
      {!cur && <div className="tiny muted" style={{ textAlign: 'center' }}>Dayly · versão {__APP_VERSION__}</div>}

      {sec === 'conta' && <div className="card">
                <Backup />
      </div>}
      {sec === 'lembretes' && <div className="card">
                <Lembretes />
      </div>}
      {sec === 'plano' && <div className="card">
                <label className="row" style={{ borderTop: 0 }}>
          <span>Início do plano (semana 1)</span>
          <input type="date" value={settings.planStart} onChange={e => e.target.value && st.setSetting('planStart', e.target.value)} className="field" style={{ width: 160, height: 40 }} />
        </label>
        <div className="tiny muted">{wi === null ? 'O plano começa em ' + shortDate(settings.planStart) + '.' : 'Hoje é a semana ' + (wi + 1) + ' de 12. A semana sempre começa na segunda.'}</div>
        <div className="row">
          <span>Dia de pesar</span>
          <select value={settings.weighDay} onChange={e => st.setSetting('weighDay', Number(e.target.value))} className="field" style={{ width: 140, height: 40 }}>
            {DIAS_LONGO.map((d, i) => <option key={d} value={i}>{d}</option>)}
          </select>
        </div>
        <button className="row" onClick={() => st.setSetting('sound', !settings.sound)} role="switch" aria-checked={settings.sound} style={{ background: 'none', border: 0, borderTop: '1px solid var(--line)', cursor: 'pointer', textAlign: 'left' }}>
          <span>Bipe no fim do descanso</span>
          <Switch on={settings.sound} />
        </button>
      </div>}
      {sec === 'metas' && <>
      <div className="card">
        <div className="lbl">Seus dados</div>
        <label className="row" style={{ borderTop: 0 }}>
          <span>Altura</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input type="text" inputMode="numeric" placeholder="165" defaultValue={settings.heightCm || ''} onBlur={e => { const v = parseInt(e.target.value, 10); if (v >= 120 && v <= 220) void st.setSetting('heightCm', v); else e.target.value = settings.heightCm ? String(settings.heightCm) : ''; }} className="field" style={{ width: 90, height: 40, textAlign: 'right' }} />
            <span className="small muted" style={{ width: 30 }}>cm</span>
          </span>
        </label>
        <label className="row">
          <span>Ano de nascimento</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input type="text" inputMode="numeric" placeholder="1990" defaultValue={settings.birthYear || ''} onBlur={e => { const v = parseInt(e.target.value, 10), y = new Date().getFullYear(); if (v >= y - 90 && v <= y - 14) void st.setSetting('birthYear', v); else e.target.value = settings.birthYear ? String(settings.birthYear) : ''; }} className="field" style={{ width: 90, height: 40, textAlign: 'right' }} />
            <span className="small muted" style={{ width: 30 }}>{st.age ? st.age + ' a' : ''}</span>
          </span>
        </label>
        <div className="row"><span>Peso</span><strong>{String(st.kg).replace('.', ',')} kg</strong></div>
        <div className="tiny muted">O peso vem da sua última pesagem{st.weights.length ? '' : ' (60 kg até você se pesar)'}.</div>
      </div>
      <div className="card">
        <div className="lbl">Metas</div>
        <label className="row" style={{ borderTop: 0 }}>
          <span>Calorias</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input key={st.goals.kcal} type="text" inputMode="numeric" defaultValue={st.goals.kcal} onBlur={e => {
              const v = parseInt(e.target.value, 10);
              if (v === st.goals.kcal) return;
              if (v >= 1000 && v <= 4000) { void st.setSetting('kcalGoal', v).then(() => st.setSetting('kcalAuto', false)); } else e.target.value = String(st.goals.kcal);
            }} className="field" style={{ width: 90, height: 40, textAlign: 'right' }} />
            <span className="small muted" style={{ width: 30 }}>kcal</span>
          </span>
        </label>
        <div className="small" style={{ background: 'var(--bg)', borderRadius: 14, padding: '10px 12px' }}>
          {!st.kcal ? 'Preencha altura e ano de nascimento: o app calcula a meta com o seu peso. Até lá, vale ' + st.goals.kcal.toLocaleString('pt-BR') + ' kcal.'
            : !settings.kcalAuto ? <>Você definiu essa meta à mão. Pelo cálculo seriam <strong>{st.kcal.goal.toLocaleString('pt-BR')} kcal</strong>.{' '}
              <button className="chip" style={{ height: 32, fontSize: 12, marginTop: 6 }} onClick={() => st.setSetting('kcalAuto', true)}>Usar o cálculo</button></>
            : <>Calculada {st.kcal.by === 'bio' ? 'pela sua massa magra (bioimpedância)' : 'pelo seu peso, altura e idade'}: o corpo gasta ~{st.kcal.bmr.toLocaleString('pt-BR')} kcal em repouso e ~{(Math.round(st.kcal.bmr * 1.3 / 10) * 10).toLocaleString('pt-BR')} no dia a dia. A meta tira uns 20% disso, e o treino entra à parte, no saldo.{st.kcal.by === 'dados' ? ' Quando registrar a bioimpedância no Progresso, ela passa a valer.' : ''} Acompanha o seu peso sozinha. Pode mudar o número se a nutricionista indicar outro.</>}
        </div>
        <div className="row"><span>Proteína (1,6 g por kg)</span><strong>{st.goals.p} g</strong></div>
        <div className="row"><span>Água (35 ml/kg + 500 ml)</span><strong>{(st.goals.water / 1000).toFixed(1).replace('.', ',')} L</strong></div>
        <div className="tiny muted">Proteína e água também seguem o seu último peso.</div>
      </div>
      </>}
      {sec === 'academia' && <div className="card">
                <div className="seg">
          {([['predio', 'Prédio'], ['grande', 'Academia grande']] as const).map(([id, l]) => (
            <button key={id} className={settings.gym === id ? 'on' : ''} onClick={() => settings.gym !== id && st.setSetting('gym', id)}>{l}</button>
          ))}
        </div>
        {settings.gym === 'predio' ? <>
          <div className="tiny muted">Marque o que existe no prédio. Se faltar algum, o app troca o exercício sozinho por um equivalente.</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {EQUIP.map(([k, label]) => {
              const on = !!settings.equip[k];
              return <button key={k} aria-pressed={on} onClick={() => st.setSetting('equip', { ...settings.equip, [k]: !on })}
                style={{ height: 40, borderRadius: 999, padding: '0 12px', font: '600 13px Inter, sans-serif', cursor: 'pointer', background: on ? 'var(--blue)' : '#fff', color: on ? '#fff' : '#3C403B', border: '1px solid ' + (on ? 'var(--blue)' : '#D8DBD2') }}>{on ? '✓ ' : ''}{label}</button>;
            })}
          </div>
        </> : <div className="tiny muted">Na academia grande o app conta com todos os aparelhos e usa os exercícios originais do plano. A lista do prédio fica guardada para quando você voltar.</div>}
        <div className="small" style={{ background: '#E6EDFD', color: 'var(--blue-d)', borderRadius: 14, padding: '10px 12px' }}>{swapsTxt}</div>
      </div>}
      {sec === 'alimentos' && <MeusAlimentos />}
      {sec === 'treinos' && <TreinosPage />}
      {sec === 'dados' && <div className="card">
                <div className="tiny muted">Tudo fica salvo neste iPhone e funciona sem internet. O arquivo de backup é uma cópia extra, se quiser guardar por fora.</div>
        <div className="grid2">
          <button className="ghost" onClick={doExport}><IShare size={18} />Exportar backup</button>
          <button className="ghost" onClick={() => fileRef.current?.click()}>Restaurar backup</button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) void doImport(f); e.target.value = ''; }} />
        <div className="row"><span>Instalado na tela de início</span><strong>{isStandalone() ? 'Sim' : 'Não'}</strong></div>
        <button className="row" style={{ background: 'none', border: 0, borderTop: '1px solid var(--line)', cursor: 'pointer', textAlign: 'left' }} onClick={async () => setPersisted(await persistStorage())}>
          <span>Proteger dados contra limpeza do iPhone</span><strong>{persisted === null ? 'Verificar' : persisted ? 'Protegido' : 'Não permitido'}</strong>
        </button>
              <details style={{ flex: 'none' }}>
        <summary className="lbl" style={{ cursor: 'pointer', minHeight: 44, display: 'flex', alignItems: 'center' }}>Diagnóstico ({errs.length})</summary>
        <div className="tiny muted" style={{ marginBottom: 6 }}>Versão {__APP_VERSION__}. Se algo der errado, tire um print daqui e me mande.</div>
        {errs.length === 0 ? <div className="tiny muted">Nenhum erro registrado.</div> : (
          <>
            <pre style={{ whiteSpace: 'pre-wrap', fontSize: 11, background: 'var(--bg)', borderRadius: 12, padding: 10, maxHeight: 200, overflow: 'auto' }}>{errs.join('\n\n')}</pre>
            <button className="ghost" onClick={() => { clearErrors(); setErrs([]); }}>Limpar</button>
          </>
        )}
      </details>
      </div>}
    </div>
  );
}

function MeusAlimentos() {
  const st = useStore();
  const [adding, setAdding] = useState(st.myFoods.length === 0);
  const remove = async (id: string, name: string) => { if (confirm('Apagar "' + name + '" dos seus alimentos?')) { await del('foods', id); st.say('Apagado: ' + name); } };
  return (
    <>
      <div className="small muted">Alimentos que você cadastrou pelo rótulo aparecem primeiro na busca da Comida. O app já vem com a tabela TACO e mais de 40 pratos e produtos do dia a dia (pizzas, batata na air fryer, iogurtes, pirão…).</div>
      {st.myFoods.length > 0 && (
        <div className="card" style={{ gap: 0, padding: '4px 16px' }}>
          {st.myFoods.map((f, k) => {
            const u = f.units[1];
            return (
              <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderTop: k ? '1px solid var(--line)' : 0 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{f.name}</div>
                  <div className="tiny muted">{u ? u.l + ' (' + u.g + (f.liquid ? ' ml' : ' g') + '): ' + Math.round((f.k * u.g) / 100) + ' kcal · ' : ''}{f.k} kcal e {String(f.p).replace('.', ',')} g de proteína em 100 {f.liquid ? 'ml' : 'g'}</div>
                </div>
                <button className="x" aria-label={'Apagar ' + f.name} onClick={() => void remove(f.id, f.name)}><ITrash size={16} /></button>
              </div>
            );
          })}
        </div>
      )}
      {adding ? (
        <div className="card">
          <div style={{ fontWeight: 700 }}>Cadastrar pelo rótulo</div>
          <MyFoodForm cta="Salvar" onSaved={() => setAdding(false)} />
        </div>
      ) : <button className="btn dark" onClick={() => setAdding(true)}>+ Cadastrar alimento</button>}
    </>
  );
}

export function Switch({ on }: { on: boolean }) {
  return (
    <span style={{ width: 50, height: 30, borderRadius: 15, background: on ? 'var(--blue)' : '#C9CCC4', display: 'flex', alignItems: 'center', padding: 3, justifyContent: on ? 'flex-end' : 'flex-start', flex: 'none' }}>
      <span style={{ width: 24, height: 24, borderRadius: 12, background: '#fff' }} />
    </span>
  );
}
