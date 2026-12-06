-- Contas a pagar criadas a partir do extrato ("É uma conta a pagar?"). Só adiciona; nada existente muda.
alter table public.contas_a_pagar
  add column if not exists no_cartao boolean not null default false,
  add column if not exists transacao_origem_id uuid references public.transacoes_bancarias (id) on delete set null;

comment on column public.contas_a_pagar.no_cartao is 'Conta que se paga no cartão: aparece na lista como lembrete, fora de "Falta pagar", "Já pago", avisos e sugestões.';
comment on column public.contas_a_pagar.transacao_origem_id is 'Lançamento do extrato a partir do qual a conta foi criada (modelo ou "No cartão"). Uma conta por lançamento.';

create unique index if not exists contas_a_pagar_origem_unica
  on public.contas_a_pagar (transacao_origem_id)
  where transacao_origem_id is not null;
