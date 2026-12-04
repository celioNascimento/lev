-- Lev: contas a pagar (fixas, avulsas e anuais) e o que já foi pago em cada mês.
-- Só acrescenta duas tabelas novas; nada que já existe é alterado, apagado ou reescrito.
-- Leitura só para membros da casa (com segundo fator); escrita apenas pelo servidor, depois de conferir quem está logado.
-- A fatura do cartão NÃO fica aqui: ela já é calculada (faturas_mes / faturas_pagas) e entra na lista só na leitura.

create table public.contas_a_pagar (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  nome text not null check (length(btrim(nome)) between 1 and 40),
  grupo text not null check (length(btrim(grupo)) between 1 and 40),
  sub text check (sub is null or length(btrim(sub)) between 1 and 40),
  recorrencia text not null check (recorrencia in ('mensal', 'anual', 'avulsa')),
  -- Dia do vencimento (mensal e anual). Dia 29, 30 ou 31 em mês curto vale o último dia do mês.
  dia smallint check (dia between 1 and 31),
  -- Mês do vencimento (só anual).
  mes smallint check (mes between 1 and 12),
  -- Data do vencimento (só avulsa).
  data_avulsa date,
  valor_estimado numeric(12, 2) not null check (valor_estimado > 0),
  -- Primeiro mês em que a conta vale e último (inclusive), no formato AAAA-MM. Sem fim = continua.
  inicio text not null check (inicio ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  fim text check (fim is null or (fim ~ '^\d{4}-(0[1-9]|1[0-2])$' and fim >= inicio)),
  criada_em timestamptz not null default now(),
  check (
    (recorrencia = 'mensal' and dia is not null and mes is null and data_avulsa is null)
    or (recorrencia = 'anual' and dia is not null and mes is not null and data_avulsa is null)
    or (recorrencia = 'avulsa' and data_avulsa is not null and dia is null and mes is null)
  )
);

create index contas_a_pagar_casa_idx on public.contas_a_pagar (casa_id);

create table public.pagamentos_conta (
  conta_id uuid not null references public.contas_a_pagar (id) on delete cascade,
  casa_id uuid not null references public.casas (id) on delete cascade,
  -- Mês a que o pagamento se refere (AAAA-MM), não o dia em que foi pago.
  competencia text not null check (competencia ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  valor_real numeric(12, 2) not null check (valor_real > 0),
  pago_em date not null,
  -- banco: o extrato é a fonte da verdade; dinheiro: o app criou um gasto manual (transacao_id).
  forma text not null check (forma in ('banco', 'dinheiro')),
  transacao_id uuid references public.transacoes_bancarias (id) on delete set null,
  criado_em timestamptz not null default now(),
  primary key (conta_id, competencia)
);

create index pagamentos_conta_casa_idx on public.pagamentos_conta (casa_id, competencia);

alter table public.contas_a_pagar enable row level security;
alter table public.pagamentos_conta enable row level security;
revoke all on public.contas_a_pagar, public.pagamentos_conta from anon, authenticated;
grant select on public.contas_a_pagar, public.pagamentos_conta to authenticated;

create policy contas_a_pagar_ver_da_minha_casa on public.contas_a_pagar
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

create policy pagamentos_conta_ver_da_minha_casa on public.pagamentos_conta
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
