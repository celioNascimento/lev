-- Lev: vários cartões. Cada cartão tem o seu fechamento e vencimento, e o pagamento de fatura
-- pode dizer qual cartão pagou. Só acrescenta (uma tabela nova e uma coluna opcional). Nada é apagado nem reescrito.
--  - config_cartao_conta: dia de fechamento (nulo = último dia do mês) e de vencimento de UM cartão. Única por cartão.
--    Quem não tem linha aqui usa a configuração da casa (config_cartao).
--  - ajustes_caixa.conta_id: cartão que o pagamento de fatura (tipo 'mes_fatura') quitou. Vazio = não informado.

create table public.config_cartao_conta (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  conta_id uuid not null references public.contas_bancarias (id) on delete cascade,
  dia_fechamento smallint check (dia_fechamento between 1 and 31),
  dia_vencimento smallint not null check (dia_vencimento between 1 and 31),
  atualizado_em timestamptz not null default now(),
  unique (conta_id)
);

create index config_cartao_conta_casa_id_idx on public.config_cartao_conta (casa_id);

alter table public.config_cartao_conta enable row level security;
revoke all on public.config_cartao_conta from anon, authenticated;
grant select on public.config_cartao_conta to authenticated;
create policy config_cartao_conta_ver_da_minha_casa on public.config_cartao_conta
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

alter table public.ajustes_caixa
  add column conta_id uuid references public.contas_bancarias (id) on delete set null;
