-- Branch de testes: cria a linha 2 de hub_estado, separada da linha 1 usada na apresentação.
-- Cole no SQL Editor do Supabase e clique em Run. Pode rodar de novo sem perder dados.
alter table public.hub_estado drop constraint if exists hub_estado_id_check;
alter table public.hub_estado add constraint hub_estado_id_check check (id in (1, 2));
insert into public.hub_estado (id) values (2) on conflict (id) do nothing;

drop policy if exists "gravar estado" on public.hub_estado;
create policy "gravar estado" on public.hub_estado for update to anon, authenticated
  using (id in (1, 2)) with check (id in (1, 2));
