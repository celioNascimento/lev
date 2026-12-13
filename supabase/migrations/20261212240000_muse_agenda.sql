-- Levia: o Muse propõe criar e excluir compromissos, e o Célio confirma no app (docs/passagem-muse-agenda.md, PR 2).
--
-- O que muda no banco:
--   1. chaves_muse ganha a coluna "escopo" (leitura | agenda). As chaves que já existem ficam "leitura" (nada muda para elas).
--   2. quadro_compromissos ganha a coluna "origem" (nula ou 'muse'). TABELA EXISTENTE ALTERADA: coluna nova, opcional, sem valor
--      para as linhas que já existem (continuam nulas = criadas no app). Nenhum dado existente é lido ou alterado.
--   3. UMA tabela nova: muse_pedidos (pedidos pendentes do Muse).
--
-- Proteção de muse_pedidos (mesmo padrão de chaves_muse): RLS ligado, NENHUMA política, acesso de anon/authenticated revogado.
-- Só o servidor (chave de serviço) lê e grava, depois de conferir a chave do Muse (propor) ou o login do dono (confirmar/recusar).
-- A chave do Muse só INSERE pedidos; quem cria ou apaga o compromisso de verdade é o app, com a sessão do dono.
--
-- Privacidade: título e local são texto livre e podem citar terceiros. Sem IP. Retenção: pedido decidido ou expirado é apagado em 30 dias
-- pela limpeza automática (PR de LGPD). A chave apagada, a conta apagada e a casa apagada levam os pedidos junto (on delete cascade).

alter table public.chaves_muse
  add column escopo text not null default 'leitura' check (escopo in ('leitura', 'agenda'));

alter table public.quadro_compromissos
  add column origem text check (origem is null or origem = 'muse');

create table public.muse_pedidos (
  id uuid primary key default gen_random_uuid(),
  chave_id uuid not null references public.chaves_muse (id) on delete cascade,
  -- Dono da chave: o único que pode confirmar ou recusar.
  user_id uuid not null references auth.users (id) on delete cascade,
  casa_id uuid not null references public.casas (id) on delete cascade,
  acao text not null check (acao in ('criar', 'excluir')),
  -- Pedido de criar: o que o Muse pode definir (mesmos limites de quadro_compromissos).
  titulo text check (titulo is null or char_length(titulo) between 1 and 80),
  dia date,
  hora_inicio time,
  hora_fim time,
  local text check (local is null or char_length(local) between 1 and 80),
  -- Pedido de excluir: o compromisso (sem chave estrangeira de propósito: se ele sumir, o pedido continua e o app mostra "já não existe").
  compromisso_id uuid,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null,
  decidido_em timestamptz,
  decisao text check (decisao is null or decisao in ('confirmado', 'recusado')),
  check (expira_em > criado_em),
  check ((decisao is null) = (decidido_em is null)),
  check (hora_fim is null or hora_inicio is not null),
  check (hora_fim is null or hora_fim > hora_inicio),
  check (
    (acao = 'criar' and titulo is not null and dia is not null and compromisso_id is null)
    or (acao = 'excluir' and compromisso_id is not null and titulo is null and dia is null and hora_inicio is null and hora_fim is null and local is null)
  )
);

alter table public.muse_pedidos enable row level security;
revoke all on public.muse_pedidos from anon, authenticated;

create index muse_pedidos_chave_idx on public.muse_pedidos (chave_id, criado_em desc);
create index muse_pedidos_user_idx on public.muse_pedidos (user_id, expira_em);
create index muse_pedidos_casa_idx on public.muse_pedidos (casa_id);
