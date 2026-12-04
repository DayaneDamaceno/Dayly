import type { ExDef } from './plan';

export type Feel = 'leve' | 'ok' | 'pesado';

export const dec = (v: number | string) => String(v).replace('.', ',');
export const roundStep = (v: number, step: number) => Math.round(v / step) * step;

export function loadTxt(ex: Pick<ExDef, 'unit' | 'assist'>, kg: number): string {
  if (!(kg > 0)) return 'peso do corpo';
  if (ex.assist) return dec(kg) + ' kg de ajuda';
  return dec(kg) + ' kg' + (ex.unit && ex.unit !== 'na máquina' ? ' ' + ex.unit : '');
}

/**
 * Próxima carga pela regra da planilha:
 * Leve = sobraram ~5 reps · Na medida = ~2 · Pesado = fez 2 a menos, sem sobra.
 * 1RM = carga × (1 + (reps + RIR)/30); próxima = 1RM / (1 + (R+1)/30), R = reps da próxima semana.
 * Limite ±15%, arredonda no passo do aparelho; "leve" sem aumento de reps sobe pelo menos 1 passo.
 * Graviton: carga efetiva = 65 − ajuda.
 */
export function nextLoad(ex: Pick<ExDef, 'step' | 'assist'>, kg: number, reps: number, feel: Feel, nextReps: number): number {
  if (!(kg > 0)) return kg;
  const eff = ex.assist ? 65 - kg : kg;
  const done = feel === 'pesado' ? Math.max(1, reps - 2) : reps;
  const rir = { leve: 5, ok: 2, pesado: 0 }[feel];
  const orm = eff * (1 + (done + rir) / 30);
  let tgt = orm / (1 + (nextReps + 1) / 30);
  const hi = eff * 1.15, lo = eff * 0.85;
  tgt = roundStep(Math.min(hi, Math.max(lo, tgt)), ex.step);
  if (tgt > hi + 1e-9) tgt -= ex.step;
  if (tgt < lo - 1e-9) tgt += ex.step;
  if (feel === 'leve' && nextReps <= reps && tgt <= eff) tgt = eff + ex.step;
  if (tgt <= 0) tgt = ex.step;
  const out = ex.assist ? 65 - tgt : tgt;
  return Math.round(Math.max(0, out) * 10) / 10;
}

export function bodyweightAdvice(reps: number, feel: Feel): string {
  return {
    leve: 'Sem carga ficou fácil: na próxima, faça ' + (reps + 3) + ' repetições ou segure um halter leve.',
    ok: 'Na medida. Mantém o movimento caprichado.',
    pesado: 'Tudo bem: faça menos repetições com boa execução.'
  }[feel];
}
