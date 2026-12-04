-- Lev: sugestões "parece paga" (ou "parece o mesmo pagamento") que a pessoa recusou, para o Lev não perguntar de novo.
-- Só acrescenta uma tabela nova; nada que já existe é alterado, apagado ou reescrito.
-- Leitura só para membros da casa (com segundo fator); escrita apenas pelo servidor, depois de conferir quem está logado.

create table public.sugestoes_recusadas (
  casa_id uuid not null references public.casas (id) on delete cascade,
  conta_id uuid not null references public.contas_a_pagar (id) on delete cascade,
  competencia text not null check (competencia ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  -- Movimentação do extrato que a pessoa disse que não é esta conta. Sem chave estrangeira: se ela sumir, a recusa fica inofensiva.
  transacao_id uuid not null,
  recusada_em timestamptz not null default now(),
  primary key (conta_id, competencia, transacao_id)
);

create index sugestoes_recusadas_casa_idx on public.sugestoes_recusadas (casa_id);

alter table public.sugestoes_recusadas enable row level security;
revoke all on public.sugestoes_recusadas from anon, authenticated;
grant select on public.sugestoes_recusadas to authenticated;
create policy sugestoes_recusadas_ver_da_minha_casa on public.sugestoes_recusadas
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
