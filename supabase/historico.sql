-- Histórico diário dos indicadores do Hub. É a base do comparativo por semana, mês, trimestre e ano.
-- Ainda não aplicado no banco: o protótipo gera 104 semanas de demonstração no navegador (bloco "evolução no tempo" de prototipo/index.html).
-- Rodar uma vez no SQL Editor do Supabase quando a coleta diária for ligada.

create table if not exists public.hub_historico (
  dia        date        not null,
  chave      text        not null,          -- mesma chave usada em EVO no protótipo: ig.main, yt.main, wa.alc, op.val...
  valor      numeric     not null,
  origem     text        not null default 'coleta',   -- coleta | lancamento | importacao
  gravado_em timestamptz not null default now(),
  primary key (dia, chave)
);

-- Catálogo dos indicadores: diz como cada um se agrupa no tempo e como aparece na tela.
create table if not exists public.hub_indicador (
  chave   text primary key,
  nome    text not null,
  canal   text not null,
  tipo    text not null check (tipo in ('estoque','fluxo','media')),  -- estoque: vale o último valor; fluxo: soma; media: média
  unidade text not null default 'n',                                  -- n | rs | rs2 | pct | h | dia
  inverso boolean not null default false,                             -- true quando menor é melhor
  fonte   text not null
);

-- Lançamentos manuais (WhatsApp Furla News e LinkedIn pessoal), um por canal e semana.
create table if not exists public.hub_lancamento (
  id         bigint generated always as identity primary key,
  canal      text        not null,
  semana     date        not null,           -- segunda-feira da semana lançada
  valores    jsonb       not null,           -- { "wa.main": 18240, "wa.alc": 8620, ... }
  quem       text        not null,
  gravado_em timestamptz not null default now(),
  unique (canal, semana)
);

alter table public.hub_historico  enable row level security;
alter table public.hub_indicador  enable row level security;
alter table public.hub_lancamento enable row level security;
-- Sem política para a chave pública: leitura e gravação passam por Edge Function com a chave de serviço,
-- como já acontece com hub_inscricoes.

create index if not exists hub_historico_chave_dia on public.hub_historico (chave, dia desc);
