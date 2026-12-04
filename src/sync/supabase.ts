import { createClient, type Session } from '@supabase/supabase-js';
import type { Remote, RemoteRow } from './engine';

// Chave "publishable": feita para ficar no app. Quem protege os dados são as regras (RLS) do banco.
export const SUPABASE_URL = 'https://jdmvtvncycdhzxlsnjcg.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_t0N6QTRO1UoS1JHmNaAgQg_YF-gNTBe';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'dayly-auth' }
});

export function supabaseRemote(session: Session): Remote {
  const userId = session.user.id;
  return {
    async push(rows: RemoteRow[]) {
      const { error } = await supabase.from('records').upsert(
        rows.map(r => ({ user_id: userId, tbl: r.tbl, key: r.key, data: r.data, deleted: r.deleted, updated_at: r.updated_at })),
        { onConflict: 'user_id,tbl,key' }
      );
      if (error) throw new Error('Envio: ' + error.message);
    },
    async pull(since: string | null, limit: number) {
      let q = supabase.from('records').select('tbl,key,data,deleted,updated_at,server_at').order('server_at', { ascending: true }).limit(limit);
      if (since) q = q.gt('server_at', since);
      const { data, error } = await q;
      if (error) throw new Error('Download: ' + error.message);
      return (data || []) as RemoteRow[];
    }
  };
}

/** Envia o código de 6 dígitos por e-mail (link não funciona no app instalado no iPhone). */
export async function sendCode(email: string) {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw new Error(traduz(error.message));
}
export async function verifyCode(email: string, token: string) {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw new Error(traduz(error.message));
}

function traduz(msg: string) {
  if (/rate limit|security purposes/i.test(msg)) return 'Muitas tentativas. Espere um minuto e tente de novo.';
  if (/expired|invalid/i.test(msg)) return 'Código inválido ou vencido. Peça um novo.';
  if (/signups not allowed/i.test(msg)) return 'Esse e-mail não tem conta neste app.';
  return msg;
}
