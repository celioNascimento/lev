-- Levia: o Muse propõe lançar um gasto manual e o Célio confirma no app (docs/passagem-muse-gasto.md, PR 2).
--
-- O que muda no banco (TABELA EXISTENTE ALTERADA: muse_pedidos):
--   1. Uma coluna nova, opcional, nula nos pedidos que já existem: nota (até 200 letras, como a nota do lançamento manual).
--      A descrição do gasto usa a coluna "titulo" (já limitada a 80), a data usa "dia", e valor, grupo e sub já existem (PR do pedido de conta).
--   2. O check de "acao" passa a aceitar 'gasto' (além de 'criar', 'excluir' e 'conta').
--   3. O check que amarra os campos a cada ação é refeito com a ação nova. Os pedidos que já existem continuam válidos.
-- Nenhuma tabela nova. Nenhuma política nova: muse_pedidos segue com RLS ligado, sem política e sem acesso para anon/authenticated
-- (só o servidor lê e grava). A chave do Muse só INSERE o pedido; quem cria o gasto é o app, com a sessão do dono, ao confirmar.
--
-- Privacidade: descrição, valor, categoria e nota do gasto são dado financeiro e saem da chave do Muse só como pedido pendente (24 h).
-- Retenção: igual aos outros pedidos (decidido ou vencido é apagado em 30 dias pela limpeza que já existe).

-- Os dois checks (o de "acao" e o que amarra os campos) têm nome definido na migration do pedido de conta, mas acha-se pelo texto da definição
-- para não depender do nome.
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
  add column nota text check (nota is null or char_length(nota) between 1 and 200);

alter table public.muse_pedidos
  add constraint muse_pedidos_acao_check check (acao in ('criar', 'excluir', 'conta', 'gasto'));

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
  );
