-- Lev: cofre de senhas (docs/passagem-cofre-de-senhas.md, PR 1: cofre pessoal).
-- O cofre é CIFRADO NO APARELHO: o banco só guarda texto cifrado (base64) que o servidor não consegue ler. Nenhuma coluna daqui tem senha,
-- chave aberta ou nome de site em claro.
--  - cofre_perfis: UMA linha por pessoa. Guarda a "chave do cofre" envelopada duas vezes (pela senha-mestra e pela chave de recuperação),
--    os parâmetros do Argon2id, o `salt`, e o par de chaves ECDH da pessoa (pública em claro; privada cifrada com a chave do cofre; já nasce
--    aqui para o espaço Família não exigir refazer o cadastro).
--  - cofre_itens: um bloco cifrado por item (senha ou nota), na casa onde ele vive. `apagado_em` = está na lixeira.
--    `versao` sobe a cada alteração: gravação com versão velha é recusada pelo servidor (duas pessoas no mesmo item).
-- Só acrescenta tabelas novas. Leitura só para quem pode (com 2º fator); escrita só pelo servidor, depois de conferir o login.

create table public.cofre_perfis (
  user_id uuid primary key references auth.users (id) on delete cascade,
  formato smallint not null default 1,
  kdf jsonb not null check (jsonb_typeof(kdf) = 'object'),
  salt text not null check (length(salt) between 16 and 128),
  vk_mestra text not null check (length(vk_mestra) between 20 and 4096),
  vk_recuperacao text not null check (length(vk_recuperacao) between 20 and 4096),
  chave_publica text not null check (length(chave_publica) between 20 and 4096),
  chave_privada_env text not null check (length(chave_privada_env) between 20 and 8192),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.cofre_perfis enable row level security;
revoke all on public.cofre_perfis from anon, authenticated;
grant select on public.cofre_perfis to authenticated;
create policy cofre_perfis_ver_o_meu on public.cofre_perfis
  for select to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt() ->> 'aal') = 'aal2');

create table public.cofre_itens (
  id uuid primary key,
  casa_id uuid not null references public.casas (id) on delete cascade,
  criado_por uuid references auth.users (id) on delete set null,
  formato smallint not null default 1,
  iv text not null check (length(iv) between 8 and 64),
  blob text not null check (length(blob) between 1 and 262144),
  versao integer not null default 1 check (versao >= 1),
  apagado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index cofre_itens_casa_idx on public.cofre_itens (casa_id);

alter table public.cofre_itens enable row level security;
revoke all on public.cofre_itens from anon, authenticated;
grant select on public.cofre_itens to authenticated;
create policy cofre_itens_ver_da_minha_casa on public.cofre_itens
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
