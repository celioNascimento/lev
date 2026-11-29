-- Lev: categorias de investimento feitas pela pessoa (ex.: "Reserva", "Longo prazo"). Servem para somar as aplicações do jeito dela.
-- Só acrescenta uma tabela nova; a tabela `investimentos` e a sincronização com o banco não são tocadas.
--  - categoria_investimento: uma categoria por aplicação (restrição única COMPLETA em investimento_id, então upsert funciona).
--    As categorias existentes são os nomes distintos desta tabela; não há lista separada.

create table public.categoria_investimento (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  investimento_id uuid not null references public.investimentos (id) on delete cascade,
  categoria text not null check (char_length(btrim(categoria)) between 1 and 40),
  atualizada_em timestamptz not null default now(),
  unique (investimento_id)
);

create index categoria_investimento_casa_id_idx on public.categoria_investimento (casa_id);

alter table public.categoria_investimento enable row level security;
revoke all on public.categoria_investimento from anon, authenticated;
grant select on public.categoria_investimento to authenticated;
create policy categoria_investimento_ver_da_minha_casa on public.categoria_investimento
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
