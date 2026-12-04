-- Lev: Quadro da Família, PR 4.1 — tarefa privada (docs/passagem-quadro-da-familia.md).
-- Acrescenta uma coluna e troca a regra de leitura das tarefas. Nenhuma tarefa existente muda: todas seguem visíveis para a família.
--  - privada: quem recebeu a tarefa (o filho, por exemplo) pode escondê-la do irmão. Privada é lida só por quem recebeu a tarefa
--    e pelos adultos. O tablet nunca lê tarefa privada. O que não é privado segue à vista de todos da família.

alter table public.quadro_tarefas add column privada boolean not null default false;

drop policy quadro_tarefas_ver on public.quadro_tarefas;

create policy quadro_tarefas_ver on public.quadro_tarefas
  for select to authenticated
  using (
    (select public.sou_da_casa(casa_id))
    and (
      not privada
      or responsavel_id = (select auth.uid())
      or (select public.meu_papel_na_casa(casa_id)) = 'adulto'
    )
  );
