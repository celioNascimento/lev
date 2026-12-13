-- Levia: chave "Casa e família" dos avisos no celular (docs/passagem-avisos-casa-familia.md, PR 1).
--
-- O que muda no banco: UMA COLUNA NOVA em avisos_preferencias. Nenhuma outra tabela é alterada e nenhum dado é lido ou mexido.
--
--   casa boolean not null default true
--     = avisos na hora da casa e da família: convite novo, tarefa ou lembrete passados para a pessoa e pedidos de permissão.
--
-- Quem já tem linha guardada passa a ter casa = true (o padrão), e quem não tem linha continua "tudo ligado".
-- As regras de acesso (RLS) e as permissões não mudam: a pessoa lê só a própria linha e só o servidor grava.
-- LGPD: continua sendo só preferência de uso, sem conteúdo de compromissos, tarefas ou lembretes.

alter table public.avisos_preferencias
  add column if not exists casa boolean not null default true;
