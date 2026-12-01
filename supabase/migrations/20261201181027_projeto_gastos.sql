-- Lev, Projetos (entrega 2): gastos reais. A pessoa marca uma compra do banco/cartão como "do projeto" (e, se quiser, de um item).
-- Só acrescenta uma tabela nova. As movimentações do banco seguem como vieram; o app lê esta tabela e soma por projeto.
--  - transacao_id: marca UMA compra.
--  - chave_parcela: marca uma compra parcelada inteira (descrição sem o "n/m" + total de parcelas + conta). Vale para todas as
--    parcelas, as já lidas e as que chegarem depois. Cada marca é OU de uma compra OU de uma chave.
--  - item_id: opcional. Se o item for apagado, o gasto continua no projeto, em "Sem item".

create table public.projeto_gastos (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  projeto_id uuid not null references public.projetos (id) on delete cascade,
  item_id uuid references public.projeto_itens (id) on delete set null,
  transacao_id uuid references public.transacoes_bancarias (id) on delete cascade,
  chave_parcela text check (chave_parcela is null or length(btrim(chave_parcela)) between 3 and 200),
  criada_em timestamptz not null default now(),
  check ((transacao_id is not null) <> (chave_parcela is not null))
);

-- Índices únicos parciais (um por tipo de marca). Gravar com "confere, depois atualiza ou cria"; upsert não funciona neles.
create unique index projeto_gastos_transacao_unica on public.projeto_gastos (transacao_id) where transacao_id is not null;
create unique index projeto_gastos_chave_unica on public.projeto_gastos (casa_id, chave_parcela) where chave_parcela is not null;
create index projeto_gastos_casa_id_idx on public.projeto_gastos (casa_id);
create index projeto_gastos_projeto_id_idx on public.projeto_gastos (projeto_id);
create index projeto_gastos_item_id_idx on public.projeto_gastos (item_id) where item_id is not null;

alter table public.projeto_gastos enable row level security;
revoke all on public.projeto_gastos from anon, authenticated;
grant select on public.projeto_gastos to authenticated;
create policy projeto_gastos_ver_da_minha_casa on public.projeto_gastos
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
