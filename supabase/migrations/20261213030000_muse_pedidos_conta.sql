-- Levia: o Muse propõe uma conta a pagar avulsa e o Célio confirma no app (docs/passagem-muse-orcamento.md, PR 4).
--
-- O que muda no banco (TABELA EXISTENTE ALTERADA: muse_pedidos):
--   1. Três colunas novas, opcionais, nulas nos pedidos que já existem: valor, grupo (categoria) e sub (subcategoria).
--      O nome da conta usa a coluna "titulo" e o vencimento usa a coluna "dia" (mesmos limites que já existem).
--   2. O check de "acao" passa a aceitar 'conta' (além de 'criar' e 'excluir').
--   3. O check que amarra os campos a cada ação é refeito com a ação nova. Os pedidos que já existem continuam válidos.
-- Nenhuma tabela nova. Nenhuma política nova: muse_pedidos segue com RLS ligado, sem política e sem acesso para anon/authenticated
-- (só o servidor lê e grava). A chave do Muse só INSERE o pedido; quem cria a conta é o app, com a sessão do dono, ao confirmar.
--
-- Privacidade: nome, valor e categoria da conta são dado financeiro e saem da chave do Muse só como pedido pendente (24 h).
-- Retenção: igual aos outros pedidos (decidido ou vencido é apagado em 30 dias pela limpeza que já existe).

-- Os dois checks antigos (o de "acao" e o que amarra os campos) foram criados sem nome, então acha-se pelo texto da definição.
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
  add column valor numeric(12, 2) check (valor is null or (valor > 0 and valor <= 10000000)),
  add column grupo text check (grupo is null or char_length(grupo) between 1 and 40),
  add column sub text check (sub is null or char_length(sub) between 1 and 40);

alter table public.muse_pedidos
  add constraint muse_pedidos_acao_check check (acao in ('criar', 'excluir', 'conta'));

alter table public.muse_pedidos
  add constraint muse_pedidos_campos_da_acao_check check (
    (
      acao = 'criar'
      and titulo is not null and dia is not null and compromisso_id is null
      and valor is null and grupo is null and sub is null
    )
    or (
      acao = 'excluir'
      and compromisso_id is not null and titulo is null and dia is null and hora_inicio is null and hora_fim is null and local is null
      and valor is null and grupo is null and sub is null
    )
    or (
      acao = 'conta'
      -- titulo = nome da conta (2 a 30 letras, como em contas a pagar); dia = vencimento.
      and titulo is not null and char_length(titulo) between 2 and 30
      and dia is not null and valor is not null and grupo is not null
      and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null
    )
  );
