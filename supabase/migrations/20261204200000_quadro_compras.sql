-- Lev: Quadro da Família, PR 1 — a lista de compras da casa (docs/passagem-quadro-da-familia.md).
-- Só acrescenta uma tabela nova. Uma lista única da casa; "loja" é só um rótulo para agrupar (mercado, farmácia...).
-- Leitura: qualquer membro da família com segundo fator (adulto, filho ou tablet), pela função sou_da_casa.
-- Gravação: só pelo servidor (cliente de serviço), depois de conferir o papel (o tablet só lê).

create table public.quadro_compras (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 80),
  loja text check (loja is null or char_length(loja) between 1 and 40),
  quantidade text check (quantidade is null or char_length(quantidade) between 1 and 30),
  comprado boolean not null default false,
  comprado_por uuid references auth.users (id) on delete set null,
  comprado_em timestamptz,
  criado_por uuid references auth.users (id) on delete set null,
  criada_em timestamptz not null default now()
);

create index quadro_compras_casa_id_idx on public.quadro_compras (casa_id);

alter table public.quadro_compras enable row level security;

create policy quadro_compras_ver on public.quadro_compras
  for select to authenticated
  using ((select public.sou_da_casa(casa_id)));
