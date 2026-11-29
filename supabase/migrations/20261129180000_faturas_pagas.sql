-- Lev: fatura marcada como paga à mão. Serve para pagamento feito fora da conta conectada (outro banco, dinheiro, Pix de outra pessoa).
-- Só acrescenta uma tabela nova. Nada é apagado nem reescrito, e nenhuma saída é criada na conta: é só a marca "esta fatura está paga".
--  - faturas_pagas: cartão + mês do VENCIMENTO (AAAA-MM) + dia do pagamento. Única por cartão e mês (restrição COMPLETA, então upsert funciona).

create table public.faturas_pagas (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  conta_id uuid not null references public.contas_bancarias (id) on delete cascade,
  mes text not null check (mes ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  pago_em date not null,
  criada_em timestamptz not null default now(),
  unique (conta_id, mes)
);

create index faturas_pagas_casa_id_idx on public.faturas_pagas (casa_id);

alter table public.faturas_pagas enable row level security;
revoke all on public.faturas_pagas from anon, authenticated;
grant select on public.faturas_pagas to authenticated;
create policy faturas_pagas_ver_da_minha_casa on public.faturas_pagas
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
