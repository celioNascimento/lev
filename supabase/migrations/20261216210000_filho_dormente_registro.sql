-- Levia: o registro da casa passa a aceitar as duas ações do perfil dormente (conserto da 20261216200000, que gravava ações fora da lista).
-- Só amplia a lista de ações permitidas em casa_registro; nenhuma linha existente muda.

alter table public.casa_registro drop constraint casa_registro_acao_check;
alter table public.casa_registro add constraint casa_registro_acao_check check (acao in (
  'removeu_membro', 'mudou_papel', 'deu_permissao', 'tirou_permissao',
  'criou_convite', 'revogou_convite', 'aceitou_convite',
  'cadastrou_filho', 'redefiniu_acesso', 'pareou_tablet', 'desligou_tablet',
  'cadastrou_filho_dormente', 'deu_acesso_ao_filho'
));
