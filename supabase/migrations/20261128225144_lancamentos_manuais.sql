-- Lev: contas e lançamentos manuais (ex.: gastos em dinheiro), nas MESMAS tabelas das contas e
-- movimentações do banco, para que extrato, categorias, observações e totais já funcionem.
-- Só afrouxa duas colunas (conexao_id e pluggy_id passam a aceitar vazio) e acrescenta colunas
-- com padrão "não é manual". Nenhuma linha existente muda. A sincronização do Pluggy só grava
-- linhas com pluggy_id, então nunca toca nas manuais.

-- 1) Contas: manual = sem conexão e sem pluggy_id; do banco = os dois preenchidos.
alter table public.contas_bancarias
  alter column conexao_id drop not null,
  alter column pluggy_id drop not null,
  add column manual boolean not null default false;

alter table public.contas_bancarias
  add constraint contas_bancarias_origem_coerente check (
    (manual and conexao_id is null and pluggy_id is null)
    or (not manual and conexao_id is not null and pluggy_id is not null)
  );

-- Para conta manual, "saldo" é o saldo inicial; o saldo atual é calculado somando os lançamentos.
comment on column public.contas_bancarias.saldo is 'Conta do banco: saldo da última leitura. Conta manual: saldo inicial.';

-- Dois nomes iguais (sem diferenciar maiúsculas) na mesma casa confundem; vale só para as manuais.
create unique index contas_manuais_nome_unico on public.contas_bancarias (casa_id, lower(nome)) where manual;

-- 2) Movimentações: manual = sem pluggy_id.
alter table public.transacoes_bancarias
  alter column pluggy_id drop not null,
  add column manual boolean not null default false;

alter table public.transacoes_bancarias
  add constraint transacoes_bancarias_origem_coerente check (
    (manual and pluggy_id is null) or (not manual and pluggy_id is not null)
  );

-- As políticas de leitura (RLS) das duas tabelas continuam as mesmas; a escrita segue só pelo servidor.
