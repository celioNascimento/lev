-- Lev: Quadro da Família, PR 5 — lembretes (docs/passagem-quadro-da-familia.md).
-- Só acrescenta uma tabela. Nada existente muda.
--  - quadro_lembretes: lembrete com dia, hora (opcional) e repetição, para uma pessoa (responsavel_id).
--    da_familia = todos da família leem, inclusive o tablet; senão é pessoal: só quem recebeu e quem criou leem.
--  - dia é a PRÓXIMA vez. Em lembrete que repete, marcar "feito" empurra dia para a vez seguinte (calculada a partir de ancora,
--    o dia original, para o dia 31 não "escorregar" para 30 nos meses curtos). Em lembrete que não repete, grava feito_em.
-- Gravação só pelo servidor, que confere o papel (adulto cria para qualquer um; filho só para si; tablet nunca; só adulto cria os da família).

create table public.quadro_lembretes (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  responsavel_id uuid not null references auth.users (id) on delete cascade,
  criado_por uuid references auth.users (id) on delete set null,
  titulo text not null check (char_length(titulo) between 1 and 80),
  dia date not null,
  ancora date not null,
  hora time,
  repete text not null default 'nao' check (repete in ('nao', 'semanal', 'quinzenal', 'mensal', 'anual')),
  da_familia boolean not null default false,
  feito_em timestamptz,
  criada_em timestamptz not null default now()
);

create index quadro_lembretes_casa_id_idx on public.quadro_lembretes (casa_id);
create index quadro_lembretes_responsavel_id_idx on public.quadro_lembretes (responsavel_id);

alter table public.quadro_lembretes enable row level security;

create policy quadro_lembretes_ver on public.quadro_lembretes
  for select to authenticated
  using (
    (select public.sou_da_casa(casa_id))
    and (
      da_familia
      or responsavel_id = (select auth.uid())
      or criado_por = (select auth.uid())
    )
  );
