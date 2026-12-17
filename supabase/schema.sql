-- Furla Intelligence Hub: estado compartilhado da apresentação.
-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar de novo sem perder dados.

-- shortcut: o estado inteiro fica em uma linha JSON e qualquer pessoa com a chave publishable
-- lê e grava. Serve só para a apresentação com dados fictícios. Com logins e senhas reais,
-- trocar por tabelas por coleção e RLS por perfil (só o Rafael decide, só a coordenação move cartões).
create table if not exists public.hub_estado (
  id int primary key check (id = 1),
  dados jsonb,                          -- vazio até o primeiro acesso, que grava a demonstração
  versao int not null default 0,        -- impede que uma gravação antiga apague uma mais nova
  atualizado_em timestamptz not null default now(),
  atualizado_por text
);

insert into public.hub_estado (id) values (1) on conflict (id) do nothing;

alter table public.hub_estado enable row level security;

drop policy if exists "ler estado" on public.hub_estado;
create policy "ler estado" on public.hub_estado for select to anon, authenticated using (true);

drop policy if exists "gravar estado" on public.hub_estado;
create policy "gravar estado" on public.hub_estado for update to anon, authenticated
  using (id = 1) with check (id = 1);

revoke all on public.hub_estado from anon, authenticated;
grant select, update on public.hub_estado to anon, authenticated;
grant select on public.hub_estado to service_role;  -- a função google confere a aprovação antes de publicar

-- Conta Google conectada (Agenda e Drive). Só as Edge Functions leem, com a service role:
-- RLS ligado e nenhuma política, então a chave publishable não vê nem grava esta tabela.
create table if not exists public.google_token (
  id int primary key check (id = 1),
  refresh_token text not null,
  escopo text,
  atualizado_em timestamptz not null default now()
);
alter table public.google_token enable row level security;
revoke all on public.google_token from anon, authenticated;
-- a service role (usada pelas Edge Functions) precisa de permissão explícita na tabela
grant select, insert, update on public.google_token to service_role;
