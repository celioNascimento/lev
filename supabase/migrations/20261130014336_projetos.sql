-- Lev: módulo Projetos (entrega 1: projeto e orçamento previsto).
-- Só acrescenta três tabelas novas. Nada existente é apagado nem reescrito.
--  - projetos: o projeto da casa (obra, compra, viagem ou meta).
--  - projeto_itens: itens do orçamento do projeto (ex.: Pintura).
--  - projeto_previsto: quanto se planeja gastar em um item em um mês (AAAA-MM). Única por item e mês
--    (restrição COMPLETA, então upsert funciona).
-- Apagar um projeto apaga só o que é dele (itens e previstos), nunca as movimentações do banco.

create table public.projetos (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 60),
  tipo text not null check (tipo in ('obra', 'compra', 'viagem', 'meta')),
  status text not null default 'planejando' check (status in ('planejando', 'andando', 'concluido', 'cancelado')),
  observacao text check (observacao is null or char_length(observacao) <= 500),
  criada_em timestamptz not null default now()
);

create index projetos_casa_id_idx on public.projetos (casa_id);

create table public.projeto_itens (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  projeto_id uuid not null references public.projetos (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 60),
  criada_em timestamptz not null default now()
);

create index projeto_itens_casa_id_idx on public.projeto_itens (casa_id);
create index projeto_itens_projeto_id_idx on public.projeto_itens (projeto_id);

create table public.projeto_previsto (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  item_id uuid not null references public.projeto_itens (id) on delete cascade,
  mes text not null check (mes ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  valor numeric(12, 2) not null check (valor > 0),
  criada_em timestamptz not null default now(),
  unique (item_id, mes)
);

create index projeto_previsto_casa_id_idx on public.projeto_previsto (casa_id);

alter table public.projetos enable row level security;
alter table public.projeto_itens enable row level security;
alter table public.projeto_previsto enable row level security;

revoke all on public.projetos, public.projeto_itens, public.projeto_previsto from anon, authenticated;
grant select on public.projetos, public.projeto_itens, public.projeto_previsto to authenticated;

create policy projetos_ver_da_minha_casa on public.projetos
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

create policy projeto_itens_ver_da_minha_casa on public.projeto_itens
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

create policy projeto_previsto_ver_da_minha_casa on public.projeto_previsto
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
