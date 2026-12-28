-- Levia: "Valor deste mês" nas contas a pagar (docs/passagem-contas-valor-do-mes.md, PR 1).
-- NÃO APLICADA ainda: só vai para a homologação com um "pode aplicar" explícito.
--
-- O que muda no banco: só acrescenta UMA tabela nova. Nenhuma tabela, coluna ou função existente é alterada, e nenhum dado é lido ou mexido.
--   contas_a_pagar_valores  o valor esperado de UM mês de uma conta (ex.: a fatura da luz de janeiro chegou com R$ 236,55), no lugar do estimado.
--                           Sem linha para o mês = o mês vale o valor_estimado da conta, como hoje.
-- O ajuste não é pagamento: quando a conta é paga, vale o valor_real de pagamentos_conta, como sempre.
--
-- Proteção: igual a pagamentos_conta. Leitura só para membro da casa com segundo fator (sou_membro_da_casa); nada para anon;
-- gravação só pelo servidor (chave de serviço), depois de conferir quem está logado e que a conta é da casa dele.
-- Some junto com a conta (on delete cascade) e com a casa. Privacidade: valor de conta é dado financeiro, como o resto de contas a pagar;
-- entra na exportação de dados (lib/privacidade/exportacao.ts) e no inventário de LGPD.

create table public.contas_a_pagar_valores (
  conta_id uuid not null references public.contas_a_pagar (id) on delete cascade,
  casa_id uuid not null references public.casas (id) on delete cascade,
  -- Mês do ajuste (AAAA-MM), o mesmo formato da competência dos pagamentos.
  competencia text not null check (competencia ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  -- Mesmos limites do valor das contas no app (maior que zero, até 10 milhões).
  valor numeric(12, 2) not null check (valor > 0 and valor <= 10000000),
  atualizado_em timestamptz not null default now(),
  primary key (conta_id, competencia)
);

create index contas_a_pagar_valores_casa_idx on public.contas_a_pagar_valores (casa_id, competencia);

alter table public.contas_a_pagar_valores enable row level security;
revoke all on public.contas_a_pagar_valores from anon, authenticated;
grant select on public.contas_a_pagar_valores to authenticated;
create policy contas_a_pagar_valores_ver_da_minha_casa on public.contas_a_pagar_valores
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
