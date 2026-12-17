-- Furla Intelligence Hub: inscrições do Programa de ligações vindas do site público.
-- Rode uma vez no SQL Editor do Supabase.
-- O site só consegue INSERIR. Ler e mudar a etapa é feito pela função "leads", com a chave HUB_CHAVE.

create table if not exists public.inscricoes (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  nome text not null check (char_length(nome) between 2 and 120),
  whatsapp text not null check (char_length(whatsapp) between 8 and 30),
  email text check (char_length(email) <= 160),
  instagram text check (char_length(instagram) <= 60),
  cidade text check (char_length(cidade) <= 80),
  tema text not null check (char_length(tema) between 5 and 1000),
  consentimento boolean not null check (consentimento),
  sessao text check (char_length(sessao) <= 60),
  utm_source text check (char_length(utm_source) <= 200),
  utm_medium text check (char_length(utm_medium) <= 200),
  utm_campaign text check (char_length(utm_campaign) <= 200),
  utm_content text check (char_length(utm_content) <= 200),
  utm_term text check (char_length(utm_term) <= 200),
  referrer text check (char_length(referrer) <= 500),
  pagina text check (char_length(pagina) <= 500),
  etapa int not null default 0 check (etapa between 0 and 5),
  nota text check (char_length(nota) <= 1000)
);

-- visitas, início de preenchimento e envios, para o funil por origem e campanha
create table if not exists public.site_eventos (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  sessao text not null check (char_length(sessao) <= 60),
  tipo text not null check (tipo in ('visita', 'inicio', 'envio')),
  utm_source text check (char_length(utm_source) <= 200),
  utm_medium text check (char_length(utm_medium) <= 200),
  utm_campaign text check (char_length(utm_campaign) <= 200),
  referrer text check (char_length(referrer) <= 500),
  pagina text check (char_length(pagina) <= 500)
);

alter table public.inscricoes enable row level security;
alter table public.site_eventos enable row level security;
revoke all on public.inscricoes, public.site_eventos from anon, authenticated;

-- o formulário só grava; ninguém de fora lê os dados pessoais
grant insert on public.inscricoes, public.site_eventos to anon;
drop policy if exists "enviar inscricao" on public.inscricoes;
create policy "enviar inscricao" on public.inscricoes for insert to anon with check (etapa = 0 and nota is null);
drop policy if exists "registrar evento" on public.site_eventos;
create policy "registrar evento" on public.site_eventos for insert to anon with check (true);

-- a função "leads" lê as duas tabelas e muda a etapa e a nota
grant select, update on public.inscricoes to service_role;
grant select on public.site_eventos to service_role;
