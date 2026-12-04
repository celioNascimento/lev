-- Lev: ferramenta Veículos (PR 3: o dinheiro). Plano em docs/passagem-veiculos.md.
-- Só acrescenta UMA tabela nova e UMA coluna nova (nula) em veiculo_abastecimentos. Nada existente é apagado nem reescrito.
--  - veiculo_gastos: a ligação com o dinheiro. A pessoa marca uma compra do banco/cartão (ou um lançamento manual) como "do veículo".
--    transacao_id marca UMA compra; chave_parcela marca uma compra parcelada inteira (mesma ideia de projeto_gastos).
--    Cada marca é OU de uma compra OU de uma chave. tipo diz que gasto é (combustível, manutenção, IPVA...); fora_da_media tira a
--    compra da média e dos tetos sugeridos de Orçamentos (por padrão a compra do veículo ENTRA na média).
--  - veiculo_abastecimentos.gasto_id: o gasto (compra) que pagou aquele abastecimento. Nulo = sem valor informado.
-- Uma compra é de UM veículo só (índice único). Não ser de um projeto ao mesmo tempo é regra do servidor.
-- As movimentações do banco seguem como vieram; o dinheiro mora num lugar só (a transação das Contas).
-- Apagar o veículo leva as marcas dele (cascata), nunca as compras. Tirar uma marca solta o abastecimento (gasto_id volta a nulo).
-- Quem lê: sou_membro_da_casa(casa_id), que já exige segundo fator E papel de adulto. Escrita só pelo servidor.

create table public.veiculo_gastos (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  veiculo_id uuid not null references public.veiculos (id) on delete cascade,
  transacao_id uuid references public.transacoes_bancarias (id) on delete cascade,
  chave_parcela text check (chave_parcela is null or length(btrim(chave_parcela)) between 3 and 200),
  tipo text not null check (tipo in ('combustivel', 'manutencao', 'ipva', 'seguro', 'licenciamento', 'lavagem', 'outros')),
  fora_da_media boolean not null default false,
  criada_em timestamptz not null default now(),
  check ((transacao_id is not null) <> (chave_parcela is not null))
);

-- Índices únicos parciais (um por tipo de marca). Gravar com "confere, depois atualiza ou cria"; upsert não funciona neles.
create unique index veiculo_gastos_transacao_unica on public.veiculo_gastos (transacao_id) where transacao_id is not null;
create unique index veiculo_gastos_chave_unica on public.veiculo_gastos (casa_id, chave_parcela) where chave_parcela is not null;
create index veiculo_gastos_casa_id_idx on public.veiculo_gastos (casa_id);
create index veiculo_gastos_veiculo_id_idx on public.veiculo_gastos (veiculo_id);

alter table public.veiculo_gastos enable row level security;
revoke all on public.veiculo_gastos from anon, authenticated;
grant select on public.veiculo_gastos to authenticated;
create policy veiculo_gastos_ver_da_minha_casa on public.veiculo_gastos
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

alter table public.veiculo_abastecimentos add column gasto_id uuid references public.veiculo_gastos (id) on delete set null;
-- Um gasto paga um abastecimento só.
create unique index veiculo_abastecimentos_gasto_unico on public.veiculo_abastecimentos (gasto_id) where gasto_id is not null;
