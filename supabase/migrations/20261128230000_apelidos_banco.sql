-- Lev: nome curto para cada banco/conta/cartão ("Nu Pagamentos S.A. - Instituição de Pagamento..." vira "Nubank").
-- Só acrescenta uma tabela nova. Nada é apagado nem reescrito.

create table public.apelidos_banco (
  casa_id uuid not null references public.casas (id) on delete cascade,
  nome_original text not null check (length(btrim(nome_original)) between 1 and 120),
  apelido text not null check (length(btrim(apelido)) between 1 and 30),
  atualizado_em timestamptz not null default now(),
  primary key (casa_id, nome_original)
);

alter table public.apelidos_banco enable row level security;
revoke all on public.apelidos_banco from anon, authenticated;
grant select on public.apelidos_banco to authenticated;
create policy apelidos_banco_ver_da_minha_casa on public.apelidos_banco
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
