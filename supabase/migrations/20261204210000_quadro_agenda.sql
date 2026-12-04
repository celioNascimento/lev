-- Lev: Quadro da Família, PR 2 — compromissos e convites (docs/passagem-quadro-da-familia.md).
-- Só acrescenta duas tabelas e uma função. Nada existente muda.
--  - quadro_compromissos: o compromisso (dia, hora opcional, local), com uma regra de repetição (as ocorrências são calculadas na tela).
--    "para_todos" = convida a casa toda (inclui o tablet, que só lê); senão só os convidados e quem criou.
--    "so_adultos" = surpresa: filho e tablet nunca enxergam.
--  - quadro_convites: um por pessoa convidada, com a resposta (vou, nao_vou, talvez) e um recado.
-- Leitura pelo banco (RLS). Gravação só pelo servidor, depois de conferir o papel (criar: adulto; responder: só o próprio convite).

create table public.quadro_compromissos (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 80),
  dia date not null,
  hora_inicio time,
  hora_fim time,
  local text check (local is null or char_length(local) between 1 and 80),
  repete text not null default 'nao' check (repete in ('nao', 'semanal', 'quinzenal', 'mensal', 'anual')),
  repete_ate date,
  so_adultos boolean not null default false,
  para_todos boolean not null default true,
  criado_por uuid references auth.users (id) on delete set null,
  criada_em timestamptz not null default now(),
  check (hora_fim is null or hora_inicio is not null),
  check (hora_fim is null or hora_fim > hora_inicio),
  check (repete_ate is null or repete <> 'nao'),
  check (repete_ate is null or repete_ate >= dia)
);

create index quadro_compromissos_casa_dia_idx on public.quadro_compromissos (casa_id, dia);

create table public.quadro_convites (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  compromisso_id uuid not null references public.quadro_compromissos (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  resposta text check (resposta is null or resposta in ('vou', 'nao_vou', 'talvez')),
  recado text check (recado is null or char_length(recado) between 1 and 140),
  respondido_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (compromisso_id, user_id)
);

create index quadro_convites_casa_id_idx on public.quadro_convites (casa_id);
create index quadro_convites_user_id_idx on public.quadro_convites (user_id);

alter table public.quadro_compromissos enable row level security;
alter table public.quadro_convites enable row level security;

-- Quem pode ver um compromisso: membro da família com 2º fator que (a) criou, (b) foi convidado ou (c) é da casa toda;
-- "só adultos" fecha para filho e tablet em qualquer caso. Em função (e não direto nas políticas) para as duas tabelas
-- se consultarem sem laço de políticas.
create function public.posso_ver_compromisso(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.quadro_compromissos c
     where c.id = p_id
       and public.sou_da_casa(c.casa_id)
       and (not c.so_adultos or public.meu_papel_na_casa(c.casa_id) = 'adulto')
       and (
         c.criado_por = (select auth.uid())
         or c.para_todos
         or exists (select 1 from public.quadro_convites v where v.compromisso_id = c.id and v.user_id = (select auth.uid()))
       )
  );
$$;

revoke all on function public.posso_ver_compromisso(uuid) from public, anon;
grant execute on function public.posso_ver_compromisso(uuid) to authenticated;

create policy quadro_compromissos_ver on public.quadro_compromissos
  for select to authenticated
  using ((select public.posso_ver_compromisso(id)));

-- Cada pessoa vê o próprio convite; quem enxerga o compromisso vê as respostas de todos (quem criou acompanha quem vai).
create policy quadro_convites_ver on public.quadro_convites
  for select to authenticated
  using (
    (select public.sou_da_casa(casa_id))
    and (user_id = (select auth.uid()) or (select public.posso_ver_compromisso(compromisso_id)))
  );
