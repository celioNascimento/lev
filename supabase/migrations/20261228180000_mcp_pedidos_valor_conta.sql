-- Levia: o Claude conectado PROPÕE um novo valor para uma conta a pagar que já existe, e a pessoa confirma no app
-- (docs/passagem-contas-valor-do-mes.md, PR 2). Depende de 20261228150000_mcp_pedidos e 20261228170000_contas_valor_do_mes.
-- NÃO APLICADA ainda: só vai para a homologação com um "pode aplicar" explícito.
--
-- O que muda no banco (UMA TABELA EXISTENTE ALTERADA: muse_pedidos; nenhuma tabela nova, nenhum dado lido ou mexido):
--   1. Quatro colunas novas, opcionais, nulas em todos os pedidos que já existem:
--        conta_id        a conta a pagar do pedido (o pedido some se a conta for apagada);
--        competencia     o mês (AAAA-MM) que muda, só no alcance "mes";
--        alcance         'mes' (só aquele mês, como "Valor deste mês") ou 'conta' (o valor estimado da conta);
--        valor_anterior  o valor que valia na hora do pedido; ao confirmar, se a conta já não estiver com ele, o pedido não aplica.
--      O nome da conta vai em "titulo" e o novo valor em "valor" (colunas e limites que já existem).
--   2. O check de "acao" passa a aceitar 'valor_conta', e o check que amarra os campos a cada ação é refeito com a ação nova.
--      O texto de cada ação antiga é o mesmo de hoje: os pedidos que já existem continuam válidos.
--   3. Um check novo: as colunas novas só existem no pedido 'valor_conta', e esse pedido só pode vir do Claude (origem 'claude').
-- Nenhuma política nova: muse_pedidos segue com RLS ligado, sem política e sem acesso para anon/authenticated (só o servidor lê e grava).
-- A conexão do Claude só INSERE o pedido; quem muda a conta de verdade é o app, com a sessão do dono (adulto, senha + código), ao confirmar.
--
-- Privacidade: nome e valores de uma conta que a casa já tem, como no pedido de conta. Retenção igual aos outros pedidos (decidido ou vencido
-- é apagado em 30 dias pela limpeza que já existe).

alter table public.muse_pedidos
  add column conta_id uuid references public.contas_a_pagar (id) on delete cascade,
  add column competencia text check (competencia is null or competencia ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  add column alcance text check (alcance is null or alcance in ('mes', 'conta')),
  add column valor_anterior numeric(12, 2) check (valor_anterior is null or (valor_anterior > 0 and valor_anterior <= 10000000));

alter table public.muse_pedidos drop constraint muse_pedidos_acao_check;
alter table public.muse_pedidos
  add constraint muse_pedidos_acao_check check (acao in ('criar', 'excluir', 'conta', 'gasto', 'plano', 'km', 'abastecimento', 'servico', 'vencimento', 'valor_conta'));

alter table public.muse_pedidos drop constraint muse_pedidos_campos_da_acao_check;
alter table public.muse_pedidos
  add constraint muse_pedidos_campos_da_acao_check check (
    (
      acao = 'criar'
      and titulo is not null and dia is not null and compromisso_id is null
      and valor is null and grupo is null and sub is null and nota is null
      and veiculo_id is null and km is null and quantidade is null and tanque_cheio is null and itens is null and tipo_vencimento is null
    )
    or (
      acao = 'excluir'
      and compromisso_id is not null and titulo is null and dia is null and hora_inicio is null and hora_fim is null and local is null
      and valor is null and grupo is null and sub is null and nota is null
      and veiculo_id is null and km is null and quantidade is null and tanque_cheio is null and itens is null and tipo_vencimento is null
    )
    or (
      acao = 'conta'
      and titulo is not null and char_length(titulo) between 2 and 30
      and dia is not null and valor is not null and grupo is not null
      and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null and nota is null
      and veiculo_id is null and km is null and quantidade is null and tanque_cheio is null and itens is null and tipo_vencimento is null
    )
    or (
      acao = 'gasto'
      and titulo is not null and char_length(titulo) between 2 and 80
      and dia is not null and valor is not null and (sub is null or grupo is not null)
      and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null
      and veiculo_id is null and km is null and quantidade is null and tanque_cheio is null and itens is null and tipo_vencimento is null
    )
    or (
      acao = 'plano'
      and titulo is not null and dia is not null and compromisso_id is null
      and valor is not null and valor > 0 and grupo is not null and sub is null and nota is null
      and veiculo_id is null and km is null and quantidade is null and tanque_cheio is null and itens is null and tipo_vencimento is null
    )
    or (
      acao = 'km'
      and veiculo_id is not null and km is not null and dia is not null
      and titulo is null and valor is null and grupo is null and sub is null and nota is null
      and quantidade is null and tanque_cheio is null and itens is null and tipo_vencimento is null
      and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null
    )
    or (
      acao = 'abastecimento'
      and veiculo_id is not null and dia is not null and km is not null and quantidade is not null and tanque_cheio is not null
      and (valor is null or valor > 0)
      and titulo is null and grupo is null and sub is null and nota is null and itens is null and tipo_vencimento is null
      and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null
    )
    or (
      acao = 'servico'
      and veiculo_id is not null and dia is not null and km is not null and itens is not null
      and (valor is null or valor > 0)
      and titulo is null and grupo is null and sub is null and nota is null and quantidade is null and tanque_cheio is null and tipo_vencimento is null
      and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null
    )
    or (
      acao = 'vencimento'
      and veiculo_id is not null and dia is not null and tipo_vencimento is not null
      and ((tipo_vencimento = 'outro' and titulo is not null and char_length(titulo) between 2 and 60) or (tipo_vencimento <> 'outro' and titulo is null))
      and (valor is null or valor > 0)
      and grupo is null and sub is null and nota is null and km is null and quantidade is null and tanque_cheio is null and itens is null
      and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null
    )
    or (
      acao = 'valor_conta'
      -- titulo = nome da conta (até 40 letras, como em contas a pagar); valor = novo valor.
      and titulo is not null and char_length(titulo) between 1 and 40
      and valor is not null
      and dia is null and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null
      and grupo is null and sub is null and nota is null
      and veiculo_id is null and km is null and quantidade is null and tanque_cheio is null and itens is null and tipo_vencimento is null
    )
  );

-- As colunas novas só existem no pedido de novo valor, que sempre traz conta, alcance e valor anterior (mês só no alcance "mes")
-- e só pode vir do Claude.
alter table public.muse_pedidos
  add constraint muse_pedidos_valor_conta_check check (
    (acao <> 'valor_conta' and conta_id is null and competencia is null and alcance is null and valor_anterior is null)
    or (
      acao = 'valor_conta' and origem = 'claude'
      and conta_id is not null and valor_anterior is not null
      and ((alcance = 'mes' and competencia is not null) or (alcance = 'conta' and competencia is null))
    )
  );
