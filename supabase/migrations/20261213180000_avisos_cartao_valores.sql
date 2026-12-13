-- Levia: chaves "Cartão e orçamento" e "Mostrar valores" dos avisos no celular (docs/passagem-avisos-cartao-orcamento.md, PR 1).
--
-- O que muda no banco: DUAS COLUNAS NOVAS em avisos_preferencias. Nenhuma outra tabela é alterada e nenhum dado é lido ou mexido.
--
--   cartao boolean not null default true
--     = avisos de fatura (vence amanhã e hoje, fechou sem total, não confere), limite do cartão e orçamento (perto do teto e estourou).
--       A coluna entra já nesta migration para o grupo inteiro usar uma migration só; a chave só aparece na tela e passa a valer na PR 2.
--   mostrar_valores boolean not null default true
--     = os avisos de adulto levam o valor (hoje: contas a pagar). Filho e tablet nunca recebem valor, qualquer que seja a chave.
--
-- Quem já tem linha guardada passa a ter as duas em true (o padrão), e quem não tem linha continua "tudo ligado".
-- As regras de acesso (RLS) e as permissões não mudam: a pessoa lê só a própria linha e só o servidor grava.
-- LGPD: continuam sendo só preferências de uso. O valor que passa a sair no aviso vai pelo Google FCM (docs/lgpd-inventario.md).

alter table public.avisos_preferencias
  add column if not exists cartao boolean not null default true,
  add column if not exists mostrar_valores boolean not null default true;
