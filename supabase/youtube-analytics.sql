-- Libera a linha 2 de google_token para o canal do YouTube (YouTube Analytics), separada da conta da Agenda e do Drive (linha 1).
-- Rodar uma vez no SQL Editor do Supabase.
alter table public.google_token drop constraint if exists google_token_id_check;
alter table public.google_token add constraint google_token_id_check check (id in (1, 2));
