-- Lev: o mês pelo caixa. Duas escolhas da pessoa sobre movimentações do banco, sem alterar o dado original:
--  - tipo 'renda': a entrada vale como renda (ex.: salário que chega como "transferência da mesma pessoa").
--  - tipo 'mes_fatura': o pagamento de fatura conta no mês escolhido (AAAA-MM), por exemplo pago em 31/10 mas da fatura de novembro.
-- Só acrescenta uma tabela nova. Nada é apagado nem reescrito.
-- Restrição única COMPLETA (não parcial), então "upsert" por (transacao_id, tipo) funciona.

create table public.ajustes_caixa (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  transacao_id uuid not null references public.transacoes_bancarias (id) on delete cascade,
  tipo text not null check (tipo in ('renda', 'mes_fatura')),
  mes text check (mes is null or mes ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  criada_em timestamptz not null default now(),
  check ((tipo = 'mes_fatura') = (mes is not null)),
  unique (transacao_id, tipo)
);

create index ajustes_caixa_casa_id_idx on public.ajustes_caixa (casa_id);

alter table public.ajustes_caixa enable row level security;
revoke all on public.ajustes_caixa from anon, authenticated;
grant select on public.ajustes_caixa to authenticated;
create policy ajustes_caixa_ver_da_minha_casa on public.ajustes_caixa
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
