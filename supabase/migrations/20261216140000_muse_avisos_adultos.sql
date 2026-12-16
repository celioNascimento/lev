-- Levia: compromisso "para quem" e aviso entre adultos pelo Muse de cada um (docs/passagem-muse-avisos-adultos.md, PR 2).
--
-- O que muda no banco:
--   1. quadro_compromissos ganha a coluna "para_quem" (id de login de UM adulto da casa). TABELA EXISTENTE ALTERADA: coluna nova, opcional,
--      nula para as linhas que já existem (continuam como hoje). Nenhum dado existente é lido ou alterado. Junto vai uma regra: compromisso
--      com "para_quem" é sempre "só adultos" e nunca "para todos" (quem escolhe os convidados é o servidor; o banco só trava o que não pode existir).
--   2. UMA tabela nova: muse_avisos (aviso pendente endereçado a cada adulto envolvido, que o Muse dele consulta com a chave dele).
--
-- Por que "para_quem" se apaga com o login (on delete set null) e não leva o compromisso junto: o compromisso também é de quem criou e de quem
-- foi convidado. Sem o dono, ele fica só "só adultos" e visível para quem criou, como qualquer compromisso sem convidados.
--
-- Proteção de muse_avisos (mesmo padrão de muse_pedidos): RLS ligado, NENHUMA política, acesso de anon/authenticated revogado.
-- Só o servidor (chave de serviço) lê e grava: o Muse consulta com a chave dele, e o servidor devolve só os avisos da pessoa dona da chave.
--
-- Privacidade:
--   - "criado" e "alterado" NÃO guardam texto: título, dia, hora, local e quem criou são lidos do compromisso na hora da consulta.
--   - "cancelado" guarda o mínimo (título, dia, hora de início; nunca o local), porque o compromisso já foi apagado. O título é texto livre e pode citar terceiros.
--   - O compromisso apagado zera compromisso_id (on delete set null), e o aviso continua até expirar. A limpeza (entregue ou expirado há 7 dias) é feita pelo servidor.
--   - A conta apagada e a casa apagada levam os avisos junto (on delete cascade).
--   - Entra no inventário de LGPD (PR 5).

alter table public.quadro_compromissos
  add column para_quem uuid references auth.users (id) on delete set null;

alter table public.quadro_compromissos
  add constraint quadro_compromissos_para_quem_check check (para_quem is null or (so_adultos and not para_todos));

create table public.muse_avisos (
  id uuid primary key default gen_random_uuid(),
  -- Destinatário: o único cujo Muse enxerga este aviso.
  user_id uuid not null references auth.users (id) on delete cascade,
  casa_id uuid not null references public.casas (id) on delete cascade,
  -- Nulo depois que o compromisso é apagado.
  compromisso_id uuid references public.quadro_compromissos (id) on delete set null,
  -- Na etapa 2 entram também 'sem_resposta' e 'sem_resposta_criador' (mudança de check numa migration própria).
  tipo text not null check (tipo in ('criado', 'alterado', 'cancelado')),
  versao integer not null check (versao >= 1),
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null,
  entregue_em timestamptz,
  -- Só no 'cancelado' (o compromisso já não existe): o mínimo para avisar. Sem local.
  titulo text check (titulo is null or char_length(titulo) between 1 and 80),
  dia date,
  hora_inicio time,
  check (expira_em > criado_em),
  check (entregue_em is null or entregue_em >= criado_em),
  check (
    (tipo = 'cancelado' and titulo is not null and dia is not null)
    or (tipo <> 'cancelado' and titulo is null and dia is null and hora_inicio is null)
  ),
  -- Não duplica: uma versão por pessoa e compromisso.
  unique (user_id, compromisso_id, versao)
);

alter table public.muse_avisos enable row level security;
revoke all on public.muse_avisos from anon, authenticated;

-- A consulta do Muse: pendentes da pessoa, mais antigos primeiro.
create index muse_avisos_pendentes_idx on public.muse_avisos (user_id, criado_em) where entregue_em is null;
create index muse_avisos_compromisso_idx on public.muse_avisos (compromisso_id);
create index muse_avisos_casa_idx on public.muse_avisos (casa_id);
-- A limpeza: entregue ou expirado há mais de 7 dias.
create index muse_avisos_expira_idx on public.muse_avisos (expira_em);
create index muse_avisos_entregue_idx on public.muse_avisos (entregue_em) where entregue_em is not null;
