-- Lev: (1) categorias criadas pela pessoa, mesmo sem nenhuma compra ainda;
-- (2) como contar a fatura do cartão por padrão: no mês da compra ou no mês do vencimento.
-- Só acrescenta (tabela nova e uma coluna com valor padrão). Nada é apagado nem reescrito.

create table public.categorias_usuario (
  casa_id uuid not null references public.casas (id) on delete cascade,
  nome text not null check (length(btrim(nome)) between 1 and 40),
  criada_em timestamptz not null default now(),
  primary key (casa_id, nome)
);

alter table public.categorias_usuario enable row level security;
revoke all on public.categorias_usuario from anon, authenticated;
grant select on public.categorias_usuario to authenticated;
create policy categorias_usuario_ver_da_minha_casa on public.categorias_usuario
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

alter table public.config_cartao
  add column contar_fatura text not null default 'compra' check (contar_fatura in ('compra', 'vencimento'));
