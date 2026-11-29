-- Lev: fatura exata. O Célio digita, todo mês, o total que o app do cartão mostra; o Lev compara com as compras lidas.
-- Só acrescenta duas tabelas novas. Nada é apagado nem reescrito; as compras do banco seguem como vieram.
--  - faturas_mes: total da fatura (digitado), fechamento e vencimento daquele mês. `mes` é o mês do VENCIMENTO (AAAA-MM).
--  - compras_fatura: a pessoa diz em qual fatura (mês do vencimento) uma compra entra, quando a regra automática errou.
-- Restrições únicas COMPLETAS (não parciais), então "upsert" funciona nas duas.

create table public.faturas_mes (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  conta_id uuid not null references public.contas_bancarias (id) on delete cascade,
  mes text not null check (mes ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  total_app numeric(12, 2) not null check (total_app >= 0),
  fechamento date,
  vencimento date,
  atualizada_em timestamptz not null default now(),
  unique (conta_id, mes)
);

create table public.compras_fatura (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  transacao_id uuid not null references public.transacoes_bancarias (id) on delete cascade,
  mes text not null check (mes ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  criada_em timestamptz not null default now(),
  unique (transacao_id)
);

create index faturas_mes_casa_id_idx on public.faturas_mes (casa_id);
create index compras_fatura_casa_id_idx on public.compras_fatura (casa_id);

alter table public.faturas_mes enable row level security;
revoke all on public.faturas_mes from anon, authenticated;
grant select on public.faturas_mes to authenticated;
create policy faturas_mes_ver_da_minha_casa on public.faturas_mes
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

alter table public.compras_fatura enable row level security;
revoke all on public.compras_fatura from anon, authenticated;
grant select on public.compras_fatura to authenticated;
create policy compras_fatura_ver_da_minha_casa on public.compras_fatura
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
