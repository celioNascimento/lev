-- Levia: o Muse devolve a "leitura" dele (achados com causa e o que fazer) e ela aparece na aba Análises (docs/passagem-analises-solucoes.md, PR 2).
--
-- O que muda no banco: UMA TABELA NOVA, muse_leituras. Nenhuma tabela existente é alterada.
--   - Uma linha por pessoa (user_id é a chave primária): a leitura nova SUBSTITUI a anterior. Sem histórico.
--   - achados: lista de 1 a 5 itens (título, causa, o que fazer, tela, urgência). O formato é conferido pelo servidor antes de gravar; o banco
--     garante só que é uma lista de 1 a 5.
--   - Vale 7 dias (expira_em). Depois disso o servidor não mostra mais e apaga a linha na próxima leitura.
--   - Cascata: apagar a chave, a pessoa ou a casa apaga a leitura.
-- RLS ligado, sem política e sem acesso para anon/authenticated: só o servidor lê e grava. A chave do Muse só GRAVA a leitura; quem vê é o dono da
-- chave, adulto, na tela Análises (pela sessão dele, lida pelo servidor).
--
-- Privacidade: o texto vem do Muse (Meta) e pode citar valores e categorias. Fica só para o dono da chave, por no máximo 7 dias, e entra em "Meus dados".
-- O Levia não confere o texto; a tela avisa isso.

create table public.muse_leituras (
  user_id uuid primary key references auth.users (id) on delete cascade,
  casa_id uuid not null references public.casas (id) on delete cascade,
  chave_id uuid not null references public.chaves_muse (id) on delete cascade,
  achados jsonb not null check (jsonb_typeof(achados) = 'array' and jsonb_array_length(achados) between 1 and 5),
  enviada_em timestamptz not null default now(),
  expira_em timestamptz not null check (expira_em > enviada_em and expira_em <= enviada_em + interval '8 days')
);

alter table public.muse_leituras enable row level security;
revoke all on public.muse_leituras from anon, authenticated;

create index muse_leituras_casa_idx on public.muse_leituras (casa_id);
create index muse_leituras_chave_idx on public.muse_leituras (chave_id);
