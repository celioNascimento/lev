-- Lev: observação livre em uma movimentação (ex.: "celular da Giselle").
-- Só acrescenta uma tabela nova. Nada é apagado nem reescrito.

create table public.notas_transacao (
  transacao_id uuid primary key references public.transacoes_bancarias (id) on delete cascade,
  casa_id uuid not null references public.casas (id) on delete cascade,
  nota text not null check (length(btrim(nota)) between 1 and 200),
  atualizado_em timestamptz not null default now()
);
create index notas_transacao_casa_id_idx on public.notas_transacao (casa_id);

alter table public.notas_transacao enable row level security;
revoke all on public.notas_transacao from anon, authenticated;
grant select on public.notas_transacao to authenticated;
create policy notas_transacao_ver_da_minha_casa on public.notas_transacao
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
