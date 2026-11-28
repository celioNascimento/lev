-- Lev: fechamento e vencimento da fatura do cartão, para mostrar o gasto "pelo caixa"
-- (a compra de outubro sai da conta em novembro, quando a fatura vence).
-- Só acrescenta (tabela nova e duas colunas opcionais). Nada é apagado nem reescrito.

-- 1) Configuração feita pela pessoa. dia_fechamento nulo = a fatura fecha no último dia do mês.
create table public.config_cartao (
  casa_id uuid primary key references public.casas (id) on delete cascade,
  dia_fechamento smallint check (dia_fechamento between 1 and 31),
  dia_vencimento smallint not null check (dia_vencimento between 1 and 31),
  atualizado_em timestamptz not null default now()
);

alter table public.config_cartao enable row level security;
revoke all on public.config_cartao from anon, authenticated;
grant select on public.config_cartao to authenticated;
create policy config_cartao_ver_da_minha_casa on public.config_cartao
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

-- 2) O que o Pluggy informar sobre a fatura de cada compra (creditCardMetadata.billForecastDate,
-- "AAAA-MM", e billClosingDate). Fica vazio quando a conexão não fornece. Quando existir,
-- vale mais que a configuração acima.
alter table public.transacoes_bancarias
  add column fatura_mes_previsto text check (fatura_mes_previsto is null or fatura_mes_previsto ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  add column fatura_fechamento date;
