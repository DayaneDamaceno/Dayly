export type Iso = string; // YYYY-MM-DD (data local)

export const iso = (d: Date): Iso =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const parse = (s: Iso): Date => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: Iso, n: number): Iso => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const diffDays = (a: Iso, b: Iso) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
/** 0 = segunda … 6 = domingo */
export const dow = (s: Iso) => (parse(s).getDay() + 6) % 7;
export const mondayOf = (s: Iso): Iso => addDays(s, -dow(s));
export const todayIso = () => iso(new Date());

export const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export const DIAS_LONGO = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const longDate = (s: Iso) => { const d = parse(s); return DIAS_LONGO[dow(s)].replace(/^./, c => c.toUpperCase()) + ' · ' + d.getDate() + ' de ' + MESES[d.getMonth()]; };
export const shortDate = (s: Iso) => { const d = parse(s); return d.getDate() + '/' + (d.getMonth() + 1); };
