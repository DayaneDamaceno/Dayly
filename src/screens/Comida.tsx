import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { db, del } from '../db';
import { COMBOS, MEALS, customFood, dec, label, makeItem, qtyTxt, searchFoods, suggestPortion, type Food, type FoodItem } from '../domain/food';
import { addDays, DIAS, dow } from '../domain/dates';
import { SheetFrame } from './Sheets';
import { IDrop, IRepeat, ISearch, IStar, ITrash, IClose } from '../ui/Icons';

const L1 = (ml: number) => (ml / 1000).toFixed(1).replace('.', ',');
const sum = (its: FoodItem[], k: 'kcal' | 'p') => its.reduce((a, b) => a + b[k], 0);

/** Linha da água: usada no Hoje e na Comida. */
export function WaterRow() {
  const st = useStore();
  const goal = st.goals.water, ml = st.waterMl, seg = goal / 10;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button onClick={() => st.setSheet('water')} style={{ flex: 1, border: 0, background: 'transparent', padding: 0, cursor: 'pointer', textAlign: 'left', font: '600 14px Inter, sans-serif', color: 'var(--ink)', minHeight: 44, display: 'flex', alignItems: 'center', gap: 6 }}>
          <IDrop />Água <strong>{L1(ml)}</strong><span className="muted" style={{ fontWeight: 500 }}>/ {L1(goal)} L</span>
        </button>
        <button className="chip" style={{ height: 40, fontSize: 13, background: '#E3F1FF', color: '#0F3D73' }} onClick={() => st.addWater(200)}>+ Copo</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, minmax(0, 1fr))', gap: 3 }} aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => <div key={i} style={{ height: 8, borderRadius: 4, background: ml >= (i + 1) * seg ? '#2F80ED' : ml > i * seg ? '#9CC8F7' : '#E3F1FF' }} />)}
      </div>
    </div>
  );
}

export function Bar({ v, max, color = 'var(--lime)' }: { v: number; max: number; color?: string }) {
  return <div style={{ height: 8, borderRadius: 4, background: '#ECEEE7', overflow: 'hidden' }}><div style={{ height: 8, borderRadius: 4, background: color, width: Math.min(100, Math.round((100 * v) / Math.max(1, max))) + '%' }} /></div>;
}

export default function Comida() {
  const st = useStore();
  const [q, setQ] = useState('');
  const md = MEALS.find(m => m.id === st.mealId)!;
  const ms = st.meals[md.id] || { items: [], done: false };
  const yItems = st.yMeals[md.id]?.items || [];
  const kcalLeft = Math.max(0, st.goals.kcal - st.eaten.kcal);
  const uses = useMemo(() => JSON.parse(localStorage.getItem('food-uses') || '{}') as Record<string, number>, [st.meals]);
  const results = q.trim() ? searchFoods(q, st.allFoods, uses) : [];
  const byId = (id: string) => st.allFoods.find(f => f.id === id);
  const pick = (f: Food) => { st.setFoodPick(f); st.setSheet('food'); };

  const combos = md.snack && !ms.done ? COMBOS.map(c => {
    const items = c.parts.map(([id, a, u]) => makeItem(byId(id)!, a, u));
    return { label: c.label, items, kcal: sum(items, 'kcal'), p: Math.round(sum(items, 'p')) };
  }).filter(c => c.kcal <= Math.max(kcalLeft, 80)).sort((a, b) => b.p - a.p).slice(0, 3) : [];

  const saveFav = async () => {
    const name = prompt('Nome do favorito:', md.name + ' ' + (st.favs.length + 1));
    if (!name || !name.trim()) return;
    const id = 'f' + Date.now().toString(36);
    await db.favs.put({ id, name: name.trim(), items: ms.items, updatedAt: Date.now() });
    st.say('Salvo nos favoritos: ' + name.trim());
  };
  const delFav = async (id: string, name: string) => {
    if (!confirm('Apagar o favorito "' + name + '"?')) return;
    await del('favs', id);
  };

  return (
    <>
      <div className="scroll" style={{ display: 'flex', gap: 6, overflowX: 'auto', margin: '8px -18px 0', padding: '0 18px', flex: 'none' }}>
        {MEALS.map(m => {
          const s = st.meals[m.id], k = sum(s?.items || [], 'kcal'), on = m.id === md.id;
          return <button key={m.id} className="chip" onClick={() => { st.setMealId(m.id); setQ(''); }}
            style={{ height: 40, fontSize: 13, flex: 'none', background: on ? 'var(--dark)' : s?.done ? '#E9F8C2' : '#fff', color: on ? '#fff' : 'var(--ink)', display: 'flex', alignItems: 'center', gap: 6 }}>
            {m.name}{k > 0 && <span style={{ fontWeight: 500, opacity: 0.8 }}>{s?.done ? '✓ ' : ''}{k}</span>}
          </button>;
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <div className="lbl">{md.time}</div>
          <h1 className="h" style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>{md.name}</h1>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="h" style={{ fontSize: 26, fontWeight: 800 }}>{sum(ms.items, 'kcal')}</div>
          <div className="tiny muted" style={{ fontWeight: 600 }}>kcal</div>
        </div>
      </div>

      <div className="card" style={{ gap: 10, padding: '12px 14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
          <span className="muted">Hoje</span>
          <span><strong>{st.eaten.kcal}</strong> <span className="muted">/ {st.goals.kcal} kcal</span> · <strong>{st.eaten.p}</strong> <span className="muted">/ {st.goals.p} g proteína</span></span>
        </div>
        <Bar v={st.eaten.p} max={st.goals.p} />
      </div>

      {!ms.done && (
        <div className="card">
          <div style={{ position: 'relative' }}>
            <label htmlFor="busca" className="sr">Buscar alimento</label>
            <input id="busca" type="search" className="field" placeholder="O que você comeu? Ex.: arroz, ovo…" value={q} onChange={e => setQ(e.target.value)} style={{ paddingLeft: 40 }} autoComplete="off" />
            <span style={{ position: 'absolute', left: 14, top: 15, color: 'var(--muted)' }}><ISearch size={18} /></span>
          </div>
          {results.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', border: '1px solid var(--line)', borderRadius: 14, overflow: 'hidden' }}>
              {results.map(f => (
                <button key={f.id} onClick={() => { pick(f); setQ(''); }} style={{ border: 0, borderBottom: '1px solid var(--line)', background: '#fff', textAlign: 'left', padding: '8px 14px', minHeight: 52, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2, cursor: 'pointer', font: '600 14px Inter, sans-serif', color: 'var(--ink)' }}>
                  <span>{f.name}</span>
                  <span className="tiny muted" style={{ fontWeight: 500 }}>{portionTxt(f)}{f.src === 'meu' ? ' · seu' : f.src === 'rotulo' ? ' · média de rótulos' : ''}</span>
                </button>
              ))}
            </div>
          )}
          {q.trim() && results.length === 0 && <div className="small muted">Não achei "{q}". Cadastre pelo rótulo: fica salvo para as próximas vezes.</div>}
          {q.trim()
            ? <button className="ghost" onClick={() => { setQ(''); st.setSheet('myfood'); }}>+ Cadastrar alimento pelo rótulo</button>
            : <>
                <div className="tiny muted" style={{ fontWeight: 600 }}>Toque para adicionar · comuns no {md.short}</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {md.sugg.map(byId).filter((f): f is Food => !!f).map(f => (
                    <button key={f.id} className="chip" style={{ height: 40, fontSize: 13 }} onClick={() => pick(f)}>+ {label(f)}</button>
                  ))}
                </div>
              </>}
        </div>
      )}

      {!ms.done && (yItems.length > 0 || st.favs.length > 0) && (
        <div className="card" style={{ gap: 8 }}>
          <div className="lbl">Atalhos</div>
          {yItems.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--bg)', borderRadius: 14, padding: '8px 8px 8px 12px' }}>
              <IRepeat size={18} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>Repetir {md.short} de ontem</div>
                <div className="tiny muted">{yItems.map(x => x.name).join(', ')} · {sum(yItems, 'kcal')} kcal</div>
              </div>
              <button className="chip on" style={{ height: 40, fontSize: 13 }} onClick={() => st.addFood(md.id, yItems, md.short + ' de ontem')}>Adicionar</button>
            </div>
          )}
          {st.favs.map(f => (
            <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--bg)', borderRadius: 14, padding: '8px 8px 8px 12px' }}>
              <IStar size={18} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{f.name}</div>
                <div className="tiny muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sum(f.items, 'kcal')} kcal · {Math.round(sum(f.items, 'p'))} g prot · {f.items.map(x => x.name).join(', ')}</div>
              </div>
              <button className="x" style={{ width: 36, height: 36, background: '#fff' }} aria-label={'Apagar favorito ' + f.name} onClick={() => void delFav(f.id, f.name)}><IClose size={14} /></button>
              <button className="chip on" style={{ height: 40, fontSize: 13 }} onClick={() => st.addFood(md.id, f.items, f.name.toLowerCase())}>Adicionar</button>
            </div>
          ))}
        </div>
      )}

      {combos.length > 0 && (
        <div className="card" style={{ background: '#FFF4E0', gap: 10 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Bateu fome? O que tem aí?</div>
          <div className="small" style={{ color: '#5A3A10' }}>Opções que cabem nas {kcalLeft} kcal que sobram hoje, as com mais proteína primeiro:</div>
          {combos.map(c => (
            <div key={c.label} style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#fff', borderRadius: 14, padding: '10px 12px' }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{c.label}</div>
                <div className="tiny muted">~{c.kcal} kcal · {c.p} g proteína</div>
              </div>
              <button className="chip on" style={{ height: 40, fontSize: 13 }} onClick={() => st.addFood(md.id, c.items, c.label.toLowerCase())}>Comi isso</button>
            </div>
          ))}
        </div>
      )}

      <div className="card" style={{ gap: 2 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingBottom: 4 }}>
          <div className="lbl">No prato</div>
          {ms.items.length > 0 && <div className="tiny muted">{ms.items.length} {ms.items.length === 1 ? 'item' : 'itens'} · {Math.round(sum(ms.items, 'p'))} g proteína</div>}
        </div>
        {ms.items.map(it => (
          <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderTop: '1px solid var(--line)', gap: 10 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600 }}>{it.name}</div>
              <div className="tiny muted">{qtyTxt(it, byId(it.fid)?.liquid)} · {dec(it.p)} g prot</div>
            </div>
            <div style={{ fontWeight: 700 }}>{it.kcal} kcal</div>
            {!ms.done && <button className="x" onClick={() => st.removeFood(md.id, it)} aria-label={'Remover ' + it.name}><ITrash size={16} /></button>}
          </div>
        ))}
        {ms.items.length === 0 && <div className="small muted" style={{ padding: '8px 0' }}>Prato vazio. Busque ou toque num alimento acima.</div>}
        {!ms.done && ms.items.length > 1 && <button className="ghost" style={{ marginTop: 8 }} onClick={saveFav}><IStar size={18} />Salvar como favorito</button>}
      </div>

      {!ms.done
        ? ms.items.length > 0 && <button className="btn lime" onClick={() => { setQ(''); void st.setMealDone(md.id, true); const nx = MEALS.slice(MEALS.indexOf(md) + 1).find(m => !st.meals[m.id]?.done); if (nx) st.setMealId(nx.id); }}>Finalizar {md.short}</button>
        : <div className="card" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <div style={{ flex: 1 }} className="small"><strong>Refeição finalizada.</strong> Comeu algo a mais ou errou? Dá pra reabrir.</div>
            <button className="chip" onClick={() => st.setMealDone(md.id, false)}>Reabrir</button>
          </div>}

      <div className="card" style={{ padding: '6px 14px' }}><WaterRow /></div>
      <div className="tiny muted" style={{ textAlign: 'center' }}>Valores por 100 g da TACO (NEPA/UNICAMP, 4ª ed.).</div>
    </>
  );
}

/** Na lista: a medida caseira, se tiver ("1 xícara (100 ml) = 9 kcal"); se não, por 100 g/ml. */
function portionTxt(f: Food) {
  const u = f.liquid ? 'ml' : 'g', hu = f.units.find(x => x.g > 1);
  return hu ? '1 ' + hu.l + ' (' + hu.g + ' ' + u + ') = ' + Math.round((hu.g * f.k) / 100) + ' kcal · ' + dec((hu.g * f.p) / 100) + ' g prot'
    : f.k + ' kcal · ' + dec(f.p) + ' g prot / 100 ' + u;
}

// ================= sheets =================

export function FoodSheet() {
  const st = useStore();
  const f = st.foodPick;
  const md = MEALS.find(m => m.id === st.mealId)!;
  const [ui, setUi] = useState(() => (f && f.units.length > 1 ? 1 : 0));
  const [amount, setAmount] = useState(() => (f && f.units.length > 1 ? '1' : f?.liquid ? '150' : '50'));
  if (!f) return null;
  const unit = f.units[Math.min(ui, f.units.length - 1)];
  const amt = parseFloat(amount.replace(',', '.')) || 0;
  const it = makeItem(f, amt, ui);
  const base = unit.g === 1;
  const presets = base ? ['50', '100', '150', '200'] : ['0,5', '1', '2', '3'];
  const sug = suggestPortion(f, md.id, st.goals.kcal, st.meals[md.id]?.items || [], id => st.allFoods.find(x => x.id === id));
  const mu = f.liquid ? ' ml' : ' g';
  return (
    <SheetFrame title={f.name} sub={f.k + ' kcal · ' + dec(f.p) + ' g de proteína por 100 ' + (f.liquid ? 'ml' : 'g')}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flex: 'none' }}>
        <label htmlFor="qtd" className="sr">Quantidade</label>
        <input id="qtd" type="text" inputMode="decimal" className="field" value={amount} onChange={e => setAmount(e.target.value)} onFocus={e => e.target.select()} style={{ width: 100, height: 56, fontSize: 24, fontWeight: 700, flex: 'none' }} />
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', flex: 1 }}>
          {f.units.map((u, i) => <button key={u.l} className={'chip' + (i === ui ? ' on' : '')} style={{ height: 44, padding: '0 12px', fontSize: 13 }} onClick={() => { setUi(i); setAmount(u.g === 1 ? (f.liquid ? '150' : '50') : '1'); }}>{u.l}</button>)}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 6, flex: 'none' }}>
        {presets.map(v => <button key={v} className="chip" style={{ flex: 1, height: 40, padding: 0, fontSize: 13 }} onClick={() => setAmount(v)}>{v === '0,5' ? '½' : v}{base ? (f.liquid ? ' ml' : ' g') : ''}</button>)}
      </div>
      {sug && <div style={{ border: '1.5px solid #C8E86A', background: '#F7FCE8', borderRadius: 14, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6, flex: 'none' }}>
        {sug.g > 0 ? <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="tiny" style={{ fontWeight: 700, color: '#4A5A12' }}>Sugerido para o seu {md.short}</div>
            <div style={{ fontWeight: 800, fontSize: 17 }}>{sug.g}{mu}{sug.unit ? <span className="small" style={{ fontWeight: 600 }}> ({sug.unit})</span> : null} <span className="small muted" style={{ fontWeight: 600 }}>· {sug.kcal} kcal</span></div>
          </div>
          <button className="chip on" style={{ height: 40, fontSize: 13, flex: 'none' }} onClick={() => { setUi(0); setAmount(String(sug.g)); }}>Usar</button>
        </div> : null}
        <div className="tiny" style={{ color: '#3C403B' }}>{sug.why} Neste {md.short} cabem ~{sug.mealKcal} kcal{sug.mealNow ? '; já tem ' + sug.mealNow : ''}.</div>
      </div>}
      <div className="small" style={{ background: 'var(--bg)', borderRadius: 14, padding: '10px 12px', flex: 'none' }}>
        {base ? '' : dec(amt) + ' ' + unit.l + ' = ' + it.g + (f.liquid ? ' ml' : ' g') + ' · '}<strong>{it.kcal} kcal</strong> · {dec(it.p)} g de proteína
      </div>
      {f.src === 'rotulo' && <div className="tiny muted" style={{ flex: 'none' }}>Valor médio de rótulos (não está na TACO). Se o seu for diferente, cadastre o seu pelo rótulo.</div>}
      {base && !f.liquid && <div className="tiny muted" style={{ flex: 'none' }}>Balança: coloque o prato, aperte TARA, sirva e digite os gramas.</div>}
      <button className="btn dark" style={{ flex: 'none' }} disabled={amt <= 0} onClick={async () => { await st.addFood(md.id, [it], label(f).toLowerCase()); st.setSheet(null); st.setFoodPick(null); }}>
        Adicionar ao {md.short} · {it.kcal} kcal
      </button>
    </SheetFrame>
  );
}

export function MyFoodSheet() {
  const st = useStore();
  return (
    <SheetFrame title="Cadastrar alimento" sub="Copie da tabela nutricional do rótulo.">
      <MyFoodForm cta="Salvar e adicionar" onSaved={f => { st.setFoodPick(f); st.setSheet('food'); }} />
    </SheetFrame>
  );
}

/** Cadastro pelo rótulo (usado na Comida e em Ajustes → Meus alimentos). */
export function MyFoodForm({ cta, onSaved }: { cta: string; onSaved: (f: Food) => void }) {
  const st = useStore();
  const [v, setV] = useState({ name: '', portion: '', g: '', kcal: '', p: '', liquid: false });
  const n = (s: string) => parseFloat(s.replace(',', '.'));
  const ok = v.name.trim().length > 1 && n(v.g) > 0 && n(v.kcal) >= 0 && n(v.p) >= 0;
  const field = (k: 'name' | 'portion' | 'g' | 'kcal' | 'p', label: string, ph: string, num = true) => (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
      <span className="tiny muted" style={{ fontWeight: 600 }}>{label}</span>
      <input className="field" inputMode={num ? 'decimal' : 'text'} placeholder={ph} value={v[k]} onChange={e => setV({ ...v, [k]: e.target.value })} />
    </label>
  );
  const save = async () => {
    const f = customFood(v.name, v.portion, n(v.g), n(v.kcal), n(v.p), v.liquid);
    await db.foods.put({ ...f, updatedAt: Date.now() });
    st.say('Cadastrado: ' + f.name);
    setV({ name: '', portion: '', g: '', kcal: '', p: '', liquid: false });
    onSaved(f);
  };
  return (
    <>
      {field('name', 'Nome', 'Ex.: Barra de proteína X', false)}
      <div className="seg" style={{ flex: 'none' }}>
        <button className={!v.liquid ? 'on' : ''} onClick={() => setV({ ...v, liquid: false })}>Sólido (g)</button>
        <button className={v.liquid ? 'on' : ''} onClick={() => setV({ ...v, liquid: true })}>Líquido (ml)</button>
      </div>
      <div style={{ display: 'flex', gap: 8, flex: 'none' }}>
        {field('portion', 'Porção (opcional)', 'Ex.: barra', false)}
        {field('g', 'Porção em ' + (v.liquid ? 'ml' : 'g'), 'Ex.: 45')}
      </div>
      <div style={{ display: 'flex', gap: 8, flex: 'none' }}>
        {field('kcal', 'kcal na porção', 'Ex.: 180')}
        {field('p', 'Proteína (g) na porção', 'Ex.: 15')}
      </div>
      <button className="btn dark" style={{ flex: 'none' }} disabled={!ok} onClick={save}>{cta}</button>
    </>
  );
}

export function WaterSheet() {
  const st = useStore();
  const [custom, setCustom] = useState('');
  const goal = st.goals.water, ml = st.waterMl;
  const log = st.waterToday?.log || [];
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(st.today, i - 6), rec = st.water7.find(x => x.date === d);
    const v = (rec?.log || []).reduce((a, b) => a + b.ml, 0);
    return { d, v, label: i === 6 ? 'Hoje' : DIAS[dow(d)] };
  });
  const max = Math.max(goal, ...week.map(x => x.v));
  return (
    <SheetFrame title="Água" sub="Toque para registrar o que bebeu">
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flex: 'none' }}>
        <div className="h" style={{ fontSize: 44, fontWeight: 800, lineHeight: 1, color: '#0F3D73' }}>{L1(ml)} L</div>
        <div className="small muted" style={{ paddingBottom: 4 }}>de {L1(goal)} L · {Math.round((100 * ml) / goal)}%</div>
      </div>
      <div style={{ flex: 'none' }}><Bar v={ml} max={goal} color="#2F80ED" /></div>
      <div className="grid3" style={{ flex: 'none' }}>
        {([['Copo', 200], ['Caneca', 300], ['Garrafa', 500]] as const).map(([l, v]) => (
          <button key={l} onClick={() => st.addWater(v)} style={{ height: 56, border: 0, borderRadius: 14, background: '#E3F1FF', color: '#0F3D73', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: 'Inter, sans-serif' }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>+ {l}</span><span style={{ fontSize: 11, fontWeight: 600 }}>{v} ml</span>
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flex: 'none' }}>
        <label htmlFor="mlx" className="sr">Outra quantidade em ml</label>
        <input id="mlx" type="text" inputMode="numeric" className="field" placeholder="Outro valor (ml)" value={custom} onChange={e => setCustom(e.target.value)} style={{ flex: 1 }} />
        <button className="chip on" style={{ height: 48 }} onClick={() => { void st.addWater(Math.round(parseFloat(custom.replace(',', '.')) || 0)); setCustom(''); }}>Adicionar</button>
      </div>
      <div style={{ flex: 'none' }}>
        <div className="lbl" style={{ paddingBottom: 6 }}>Hoje</div>
        {log.map((w, i) => ({ w, i })).reverse().map(({ w, i }) => (
          <div key={i + w.t} className="row">
            <span className="muted" style={{ width: 48 }}>{w.t}</span>
            <span style={{ flex: 1, fontWeight: 600 }}>{w.ml} ml</span>
            <button className="x" onClick={() => st.removeWater(i)} aria-label="Apagar registro de água"><ITrash size={16} /></button>
          </div>
        ))}
        {log.length === 0 && <div className="small muted">Nada registrado ainda.</div>}
      </div>
      <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="lbl">Últimos 7 dias</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6, alignItems: 'end', height: 92 }}>
          {week.map(x => (
            <div key={x.d} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, justifyContent: 'flex-end', height: 92 }}>
              <div style={{ fontSize: 10, fontWeight: 600 }}>{x.v ? L1(x.v) : ''}</div>
              <div style={{ width: '100%', height: Math.max(4, Math.round((56 * x.v) / max)), borderRadius: 6, background: x.v >= goal ? '#2F80ED' : x.v ? '#9CC8F7' : '#E3F1FF' }} />
              <div className="muted" style={{ fontSize: 11, fontWeight: 700 }}>{x.label}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="tiny muted" style={{ flex: 'none' }}>Meta: 35 ml por kg do seu último peso + 500 ml pelo treino. Os lembretes de água chegam na fase 5.</div>
    </SheetFrame>
  );
}
