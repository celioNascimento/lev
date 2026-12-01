-- Lev: tags nos gastos (ex.: "Viagem Gramado", "Aniversário da mãe"). Só acrescenta duas tabelas novas.
-- Nada que já existe é alterado, apagado ou reescrito.
--  - tags: o nome, um período opcional (para o Lev sugerir as compras daquelas datas) e se ela fica "fora da média"
--    (o gasto continua valendo no mês e no total, mas não entra nas médias nem nos tetos sugeridos).
--  - tag_transacao: quais movimentações têm cada tag (uma movimentação pode ter várias tags).

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 40),
  fora_da_media boolean not null default false,
  inicio date,
  fim date,
  criada_em timestamptz not null default now(),
  check ((inicio is null) = (fim is null)),
  check (inicio is null or fim >= inicio)
);
create unique index tags_casa_nome_idx on public.tags (casa_id, lower(btrim(nome)));

create table public.tag_transacao (
  tag_id uuid not null references public.tags (id) on delete cascade,
  transacao_id uuid not null references public.transacoes_bancarias (id) on delete cascade,
  casa_id uuid not null references public.casas (id) on delete cascade,
  primary key (tag_id, transacao_id)
);
create index tag_transacao_transacao_id_idx on public.tag_transacao (transacao_id);
create index tag_transacao_casa_id_idx on public.tag_transacao (casa_id);

alter table public.tags enable row level security;
revoke all on public.tags from anon, authenticated;
grant select on public.tags to authenticated;
create policy tags_ver_da_minha_casa on public.tags
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

alter table public.tag_transacao enable row level security;
revoke all on public.tag_transacao from anon, authenticated;
grant select on public.tag_transacao to authenticated;
create policy tag_transacao_ver_da_minha_casa on public.tag_transacao
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
