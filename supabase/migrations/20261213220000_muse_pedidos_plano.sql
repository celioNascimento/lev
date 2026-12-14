-- Levia: o Muse propõe um PLANO do casal (compromisso com valor previsto) e o Célio confirma no app, escolhendo quem vê
-- (docs/passagem-datas-da-familia.md, PR 3).
--
-- O que muda no banco (TABELA EXISTENTE ALTERADA: muse_pedidos). Nenhuma tabela nova, nenhuma coluna nova, nenhuma política nova:
--   1. O check de "acao" passa a aceitar 'plano' (além de 'criar', 'excluir', 'conta' e 'gasto').
--   2. O check que amarra os campos a cada ação é refeito com a ação nova. Os pedidos que já existem continuam válidos.
-- As colunas que o plano usa já existem: titulo, dia, hora_inicio, hora_fim, local, valor e grupo.
-- muse_pedidos segue com RLS ligado, sem política e sem acesso para anon/authenticated (só o servidor lê e grava). A chave do Muse só INSERE
-- o pedido; quem cria o compromisso e o custo é o app, com a sessão do dono, ao confirmar.
--
-- Privacidade: título, dia, hora, local, valor e categoria do plano são dado do casal (e o valor é dado financeiro) e saem da chave do Muse
-- só como pedido pendente (24 h). Retenção: igual aos outros pedidos (decidido ou vencido é apagado em 30 dias pela limpeza que já existe).

-- Os dois checks (o de "acao" e o que amarra os campos) são achados pelo texto da definição, para não depender do nome.
do $$
declare r record;
begin
  for r in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.muse_pedidos'::regclass
      and c.contype = 'c'
      and (pg_get_constraintdef(c.oid) ilike '%acao%')
  loop
    execute format('alter table public.muse_pedidos drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.muse_pedidos
  add constraint muse_pedidos_acao_check check (acao in ('criar', 'excluir', 'conta', 'gasto', 'plano'));

alter table public.muse_pedidos
  add constraint muse_pedidos_campos_da_acao_check check (
    (
      acao = 'criar'
      and titulo is not null and dia is not null and compromisso_id is null
      and valor is null and grupo is null and sub is null and nota is null
    )
    or (
      acao = 'excluir'
      and compromisso_id is not null and titulo is null and dia is null and hora_inicio is null and hora_fim is null and local is null
      and valor is null and grupo is null and sub is null and nota is null
    )
    or (
      acao = 'conta'
      -- titulo = nome da conta (2 a 30 letras, como em contas a pagar); dia = vencimento.
      and titulo is not null and char_length(titulo) between 2 and 30
      and dia is not null and valor is not null and grupo is not null
      and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null and nota is null
    )
    or (
      acao = 'gasto'
      -- titulo = descrição do gasto (2 a 80 letras); dia = data do gasto; grupo é opcional (sem grupo cai em "Outros" ao confirmar) e a sub só existe com grupo.
      and titulo is not null and char_length(titulo) between 2 and 80
      and dia is not null and valor is not null
      and (sub is null or grupo is not null)
      and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null
    )
    or (
      acao = 'plano'
      -- Compromisso (titulo, dia, hora e local como em 'criar') mais o custo previsto: valor > 0 e a categoria (grupo). Sem subcategoria nem nota.
      and titulo is not null and dia is not null and compromisso_id is null
      and valor is not null and valor > 0 and grupo is not null
      and sub is null and nota is null
    )
  );
