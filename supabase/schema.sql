-- Dayly: backup na nuvem
-- Como usar: Supabase → SQL Editor → New query → colar tudo → Run.
-- Pode rodar de novo sem problema (não apaga dados).

-- Uma tabela única guarda uma cópia de cada registro do app (treinos, cargas, semanas, pesos, ajustes…).
-- Assim, quando o app ganhar telas novas (comida, água, ciclo), não precisa mexer aqui.
create table if not exists public.records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  tbl        text        not null,               -- qual "gaveta" do app: workouts, loads, weeks…
  key        text        not null,               -- chave do registro (ex.: a data do treino)
  data       jsonb,                              -- o registro em si
  deleted    boolean     not null default false, -- apagado no app (mantém a marca para sincronizar)
  updated_at bigint      not null,               -- quando foi alterado no celular (ms)
  server_at  timestamptz not null default now(), -- quando chegou aqui (para baixar só o que mudou)
  primary key (user_id, tbl, key)
);

create index if not exists records_user_server_at on public.records (user_id, server_at);

-- Segurança: cada pessoa só enxerga e altera as próprias linhas.
alter table public.records enable row level security;

drop policy if exists "ler os próprios registros" on public.records;
create policy "ler os próprios registros" on public.records
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "criar os próprios registros" on public.records;
create policy "criar os próprios registros" on public.records
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "alterar os próprios registros" on public.records;
create policy "alterar os próprios registros" on public.records
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.records from anon;
grant select, insert, update on public.records to authenticated;

-- Carimba a hora de chegada e ignora uma versão mais antiga que chegue depois de uma mais nova.
create or replace function public.records_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return old;
  end if;
  new.server_at := now();
  return new;
end $$;

drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records
  for each row execute function public.records_touch();
