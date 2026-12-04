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

/** Entrar com e-mail e senha (sem depender de e-mail enviado: funciona no app instalado no iPhone). */
export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(traduz(error.message));
}
/** Cria a conta. Com "Confirm email" desligado no Supabase, já entra direto. */
export async function signUp(email: string, password: string): Promise<'ok' | 'confirm'> {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw new Error(traduz(error.message));
  return data.session ? 'ok' : 'confirm';
}

function traduz(msg: string) {
  if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.';
  if (/email not confirmed/i.test(msg)) return 'Esse e-mail ainda não foi confirmado. Desligue "Confirm email" no Supabase e crie a conta de novo.';
  if (/already registered|already exists/i.test(msg)) return 'Esse e-mail já tem conta: use Entrar.';
  if (/signups not allowed|signup.*disabled/i.test(msg)) return 'Criar conta está desligado neste app.';
  if (/password.*(at least|short|weak)/i.test(msg)) return 'Senha fraca: use pelo menos 8 caracteres (o iPhone sugere uma forte).';
  if (/rate limit|security purposes/i.test(msg)) return 'Muitas tentativas. Espere um minuto e tente de novo.';
  if (/fetch|network/i.test(msg)) return 'Sem conexão com a internet.';
  return msg;
}
