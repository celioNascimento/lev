-- Lev: (1) correções de categoria feitas pela pessoa (por compra ou por estabelecimento);
-- (2) renda mensal da casa, com vigência (muda ao longo do tempo); (3) teto por categoria.
-- Só acrescenta. Leitura só para membros da casa (com segundo fator). Escrita apenas pelo
-- servidor, depois de conferir quem está logado (chave de serviço, que ignora RLS).

-- 1) Uma linha é OU uma regra por trecho do nome ("todas as compras da padaria") OU a correção
-- de uma compra específica. A compra específica vale mais que a regra por trecho.
create table public.regras_categoria (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  grupo text not null check (length(btrim(grupo)) between 1 and 40),
  trecho text check (trecho is null or length(btrim(trecho)) between 2 and 80),
  transacao_id uuid references public.transacoes_bancarias (id) on delete cascade,
  criada_em timestamptz not null default now(),
  check ((trecho is not null) <> (transacao_id is not null))
);
create unique index regras_categoria_trecho_unico on public.regras_categoria (casa_id, trecho) where trecho is not null;
create unique index regras_categoria_transacao_unica on public.regras_categoria (transacao_id) where transacao_id is not null;
create index regras_categoria_casa_id_idx on public.regras_categoria (casa_id);

-- 2) Renda mensal da casa (soma das pessoas). Cada linha vale a partir de "vigente_desde".
create table public.renda_casa (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  vigente_desde date not null,
  valor numeric(16, 2) not null check (valor > 0),
  criada_em timestamptz not null default now(),
  unique (casa_id, vigente_desde)
);
create index renda_casa_casa_id_idx on public.renda_casa (casa_id);

-- 3) Teto mensal por categoria (o nome é o da categoria, inclusive as criadas pela pessoa).
create table public.orcamentos_categoria (
  casa_id uuid not null references public.casas (id) on delete cascade,
  grupo text not null check (length(btrim(grupo)) between 1 and 40),
  teto numeric(16, 2) not null check (teto > 0),
  atualizado_em timestamptz not null default now(),
  primary key (casa_id, grupo)
);

alter table public.regras_categoria enable row level security;
revoke all on public.regras_categoria from anon, authenticated;
grant select on public.regras_categoria to authenticated;
create policy regras_categoria_ver_da_minha_casa on public.regras_categoria
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

alter table public.renda_casa enable row level security;
revoke all on public.renda_casa from anon, authenticated;
grant select on public.renda_casa to authenticated;
create policy renda_casa_ver_da_minha_casa on public.renda_casa
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

alter table public.orcamentos_categoria enable row level security;
revoke all on public.orcamentos_categoria from anon, authenticated;
grant select on public.orcamentos_categoria to authenticated;
create policy orcamentos_categoria_ver_da_minha_casa on public.orcamentos_categoria
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
