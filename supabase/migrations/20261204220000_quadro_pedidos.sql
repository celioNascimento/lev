-- Lev: Quadro da Família, PR 3 — pedidos de permissão (docs/passagem-quadro-da-familia.md).
-- Só acrescenta três tabelas. Nada existente muda.
--  - quadro_pedidos: o pedido do filho ("Posso ir ao aniversário do João, sábado 15h?"). "situacao" só sai de "aberto" quando
--    o servidor confere a regra: TODOS os adultos viram o pedido e há resposta. Por isso o filho nunca enxerga a decisão antes da hora.
--  - quadro_pedidos_vistos: quais adultos abriram o pedido.
--  - quadro_pedidos_respostas: a resposta de cada adulto (pode / nao_pode), com recado.
-- Leitura: o pedido é do filho que o fez e dos adultos; vistos e respostas só dos adultos (o filho nunca lê quem respondeu o quê).
-- Gravação só pelo servidor, que confere o papel e aplica a regra.

create table public.quadro_pedidos (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  filho_id uuid not null references auth.users (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 80),
  dia date not null,
  hora_inicio time,
  local text check (local is null or char_length(local) between 1 and 80),
  recado text check (recado is null or char_length(recado) between 1 and 140),
  situacao text not null default 'aberto' check (situacao in ('aberto', 'aprovado', 'negado', 'conversar')),
  recado_resposta text check (recado_resposta is null or char_length(recado_resposta) between 1 and 140),
  compromisso_id uuid references public.quadro_compromissos (id) on delete set null,
  criada_em timestamptz not null default now(),
  decidida_em timestamptz
);

create index quadro_pedidos_casa_id_idx on public.quadro_pedidos (casa_id);
create index quadro_pedidos_filho_id_idx on public.quadro_pedidos (filho_id);

create table public.quadro_pedidos_vistos (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  pedido_id uuid not null references public.quadro_pedidos (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  visto_em timestamptz not null default now(),
  unique (pedido_id, user_id)
);

create index quadro_pedidos_vistos_casa_id_idx on public.quadro_pedidos_vistos (casa_id);

create table public.quadro_pedidos_respostas (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  pedido_id uuid not null references public.quadro_pedidos (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  decisao text not null check (decisao in ('pode', 'nao_pode')),
  recado text check (recado is null or char_length(recado) between 1 and 140),
  respondido_em timestamptz not null default now(),
  unique (pedido_id, user_id)
);

create index quadro_pedidos_respostas_casa_id_idx on public.quadro_pedidos_respostas (casa_id);

alter table public.quadro_pedidos enable row level security;
alter table public.quadro_pedidos_vistos enable row level security;
alter table public.quadro_pedidos_respostas enable row level security;

-- O filho lê só os pedidos dele; adulto lê os da casa. Tablet (papel quadro) nunca lê.
create policy quadro_pedidos_ver on public.quadro_pedidos
  for select to authenticated
  using (
    (select public.sou_da_casa(casa_id))
    and (filho_id = (select auth.uid()) or (select public.meu_papel_na_casa(casa_id)) = 'adulto')
  );

-- Vistos e respostas: só adultos (sou_membro_da_casa já exige adulto e segundo fator).
create policy quadro_pedidos_vistos_ver on public.quadro_pedidos_vistos
  for select to authenticated
  using ((select public.sou_membro_da_casa(casa_id)));

create policy quadro_pedidos_respostas_ver on public.quadro_pedidos_respostas
  for select to authenticated
  using ((select public.sou_membro_da_casa(casa_id)));
