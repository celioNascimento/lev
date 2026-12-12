-- Levia: chaves pessoais do Muse (agente da Meta), só leitura (docs/passagem-muse.md, PR 2).
-- Cada chave é gerada pelo Célio (adulto, com segundo fator) e colada no cofre de credenciais do Muse.
-- O Muse a envia em "Authorization: Bearer", e o servidor descobre pela chave quem é a pessoa e qual é a casa Família.
--
-- O que muda no banco: UMA tabela nova (chaves_muse). Nenhuma tabela existente é alterada e nenhum dado existente é lido ou alterado.
--
-- Proteção (mesmo padrão de aparelhos_widget): RLS ligado, NENHUMA política, acesso de anon/authenticated revogado.
-- Só o servidor (chave de serviço) lê e grava, depois de conferir o login (gerar/revogar) ou o hash da chave (usar).
--
-- Privacidade: a chave inteira NUNCA é guardada, só o hash SHA-256 e um prefixo para identificar a chave na lista. NÃO guarda IP.
-- Retenção: chave revogada ou expirada fica 30 dias na lista (histórico) e depois é apagada pelo próprio servidor.
-- A conta apagada leva as chaves junto (on delete cascade).

create table public.chaves_muse (
  id uuid primary key default gen_random_uuid(),
  -- De quem é a chave (só adulto, conferido pelo servidor ao gerar).
  user_id uuid not null references auth.users (id) on delete cascade,
  -- A casa Família que a chave enxerga. Se a casa for apagada, a chave vai junto.
  casa_id uuid not null references public.casas (id) on delete cascade,
  nome text not null check (btrim(nome) <> '' and char_length(nome) <= 40),
  -- "lev_muse_" + 6 letras do miolo: só identifica a chave na lista, não serve para usá-la.
  prefixo text not null check (prefixo ~ '^lev_muse_[A-Za-z0-9_-]{6}$'),
  -- SHA-256 da chave inteira, em hexadecimal.
  hash text not null unique check (hash ~ '^[0-9a-f]{64}$'),
  criada_em timestamptz not null default now(),
  expira_em timestamptz not null,
  ultimo_uso_em timestamptz,
  revogada_em timestamptz,
  check (expira_em > criada_em),
  check (ultimo_uso_em is null or ultimo_uso_em >= criada_em)
);

alter table public.chaves_muse enable row level security;
revoke all on public.chaves_muse from anon, authenticated;

create index chaves_muse_user_id_idx on public.chaves_muse (user_id);
create index chaves_muse_casa_id_idx on public.chaves_muse (casa_id);
