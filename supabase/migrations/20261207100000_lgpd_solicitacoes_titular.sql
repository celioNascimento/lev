-- Lev: pedidos do titular dos dados (docs/passagem-lgpd.md, PR 5).
-- A pessoa pede acesso, correção, anonimização ou bloqueio, portabilidade etc. (LGPD, art. 18); o encarregado responde em até 15 dias.
--
-- O que muda no banco: UMA tabela nova (solicitacoes_titular). Nenhuma tabela existente é alterada, nenhuma função é criada e
-- nenhum dado existente é lido ou alterado por esta migration.
--
-- Como a proteção funciona (mesmo padrão de consentimentos e exclusoes_conta): RLS ligado, NENHUMA política, acesso de
-- anon/authenticated revogado. Só o servidor (chave de serviço) lê e grava, depois de conferir o login e passar o id da SESSÃO.
-- O navegador nunca fala direto com esta tabela.
--
-- Sobre apagar a conta (PR 4): user_id, titular_id e respondida_por usam "on delete set null". Ao apagar o login a linha continua,
-- sem identificar ninguém pelo id. ATENÇÃO: descricao e resposta são texto livre e podem citar a pessoa; o prazo de guarda e a
-- limpeza desse texto entram no PR 6 (retenção).

create table public.solicitacoes_titular (
  id uuid primary key default gen_random_uuid(),
  -- Quem fez o pedido (a pessoa logada).
  user_id uuid references auth.users (id) on delete set null,
  -- De quem são os dados. Nulo = da própria pessoa; preenchido = um filho da família (pedido feito pelo adulto responsável).
  titular_id uuid references auth.users (id) on delete set null,
  tipo text not null check (tipo in ('acesso', 'correcao', 'anonimizacao_bloqueio', 'portabilidade', 'compartilhamento', 'oposicao', 'outro')),
  descricao text not null check (btrim(descricao) <> '' and char_length(descricao) <= 2000),
  estado text not null default 'aberta' check (estado in ('aberta', 'em_andamento', 'atendida', 'negada')),
  criada_em timestamptz not null default now(),
  -- Fim do prazo de resposta (criada_em + 15 dias corridos; o servidor calcula a partir de lib/legal/controlador.ts).
  prazo_em timestamptz not null,
  respondida_em timestamptz,
  resposta text check (resposta is null or char_length(resposta) <= 2000),
  respondida_por uuid references auth.users (id) on delete set null,
  check (prazo_em >= criada_em),
  -- Resposta final (atendida ou negada) exige data e texto; antes disso, nenhum dos dois é obrigatório.
  check ((estado in ('atendida', 'negada')) = (respondida_em is not null)),
  check (estado not in ('atendida', 'negada') or (resposta is not null and btrim(resposta) <> ''))
);

alter table public.solicitacoes_titular enable row level security;
revoke all on public.solicitacoes_titular from anon, authenticated;

create index solicitacoes_titular_user_id_idx on public.solicitacoes_titular (user_id);
create index solicitacoes_titular_titular_id_idx on public.solicitacoes_titular (titular_id);
create index solicitacoes_titular_respondida_por_idx on public.solicitacoes_titular (respondida_por);

-- A fila do encarregado olha só o que ainda está em aberto, do prazo mais curto para o mais longo.
create index solicitacoes_titular_fila_idx
  on public.solicitacoes_titular (prazo_em)
  where estado in ('aberta', 'em_andamento');
