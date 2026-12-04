-- Lev: Quadro da Família, PR 4 — tarefas (docs/passagem-quadro-da-familia.md).
-- Só acrescenta uma tabela. Nada existente muda.
--  - quadro_tarefas: tarefa de escola ou de casa, com responsável, prazo e matéria (opcional). O responsável marca "feita";
--    o adulto confere ("conferida"). Tarefa de adulto fecha ao marcar feita (o servidor grava as duas datas).
--  - repete_semanal: ao conferir, o servidor cria a tarefa da semana seguinte, ligada à anterior por origem_id.
--    O índice único em origem_id garante que duas conferências ao mesmo tempo nunca criem duas tarefas seguintes.
-- Leitura: todos da família (adulto, filho e tablet) leem as tarefas da casa, com segundo fator.
-- Gravação só pelo servidor, que confere o papel (adulto cria para qualquer um; filho só para si; tablet nunca).

create table public.quadro_tarefas (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  responsavel_id uuid not null references auth.users (id) on delete cascade,
  criado_por uuid references auth.users (id) on delete set null,
  titulo text not null check (char_length(titulo) between 1 and 80),
  materia text check (materia is null or char_length(materia) between 1 and 40),
  prazo date not null,
  repete_semanal boolean not null default false,
  origem_id uuid references public.quadro_tarefas (id) on delete set null,
  feita_em timestamptz,
  conferida_em timestamptz,
  conferida_por uuid references auth.users (id) on delete set null,
  criada_em timestamptz not null default now(),
  -- Ninguém confere o que ainda não foi feito.
  constraint quadro_tarefas_conferida_depois_de_feita check (conferida_em is null or feita_em is not null)
);

create index quadro_tarefas_casa_id_idx on public.quadro_tarefas (casa_id);
create index quadro_tarefas_responsavel_id_idx on public.quadro_tarefas (responsavel_id);
create unique index quadro_tarefas_origem_id_key on public.quadro_tarefas (origem_id) where origem_id is not null;

alter table public.quadro_tarefas enable row level security;

create policy quadro_tarefas_ver on public.quadro_tarefas
  for select to authenticated
  using ((select public.sou_da_casa(casa_id)));
