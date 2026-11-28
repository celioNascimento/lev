-- Lev: dinheiro que não saiu da casa (Pix para a esposa, saque que vira "Dinheiro") não pode contar como gasto.
-- Só acrescenta uma tabela nova. Nada é apagado nem reescrito; as movimentações do banco seguem como vieram.
-- O app lê esta tabela e trata as linhas marcadas como "entre contas suas" (a categoria do Pluggy não é alterada no banco).
--  - transacao_id: marca uma movimentação (ex.: um saque). contrapartida_id: a entrada criada na conta manual.
--  - trecho: uma pessoa da casa (texto normalizado do nome no Pix); vale para todas as movimentações com esse nome.

create table public.transferencias_internas (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  transacao_id uuid references public.transacoes_bancarias (id) on delete cascade,
  trecho text check (trecho is null or length(btrim(trecho)) between 4 and 40),
  contrapartida_id uuid references public.transacoes_bancarias (id) on delete set null,
  criada_em timestamptz not null default now(),
  check ((transacao_id is not null) <> (trecho is not null)),
  check (contrapartida_id is null or transacao_id is not null)
);

-- Índices únicos parciais (um por tipo de marca). Gravar com "atualiza, senão cria"; upsert não funciona neles.
create unique index transferencias_internas_transacao_unica on public.transferencias_internas (transacao_id) where transacao_id is not null;
create unique index transferencias_internas_trecho_unico on public.transferencias_internas (casa_id, trecho) where trecho is not null;
create index transferencias_internas_casa_id_idx on public.transferencias_internas (casa_id);
create index transferencias_internas_contrapartida_idx on public.transferencias_internas (contrapartida_id) where contrapartida_id is not null;

alter table public.transferencias_internas enable row level security;
revoke all on public.transferencias_internas from anon, authenticated;
grant select on public.transferencias_internas to authenticated;
create policy transferencias_internas_ver_da_minha_casa on public.transferencias_internas
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
