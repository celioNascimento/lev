-- Lev: celulares que ligaram o aviso das contas a pagar (Web Push). Uma pessoa pode ter vários celulares.
-- Só acrescenta uma tabela nova; nada que já existe é alterado, apagado ou reescrito.
-- O endereço e as chaves do celular NÃO podem ser lidos por ninguém de fora: sem nenhuma permissão para quem está logado,
-- só o servidor (chave de serviço) lê e grava, depois de conferir quem está logado.

create table public.assinaturas_push (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Endereço do celular no serviço de push do navegador. Cada navegador tem um só: se outra pessoa entrar nele, vira dela.
  endpoint text not null unique check (endpoint like 'https://%' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) between 1 and 200),
  auth text not null check (length(auth) between 1 and 200),
  criada_em timestamptz not null default now()
);

create index assinaturas_push_user_idx on public.assinaturas_push (user_id);

alter table public.assinaturas_push enable row level security;
revoke all on public.assinaturas_push from anon, authenticated;
-- Sem nenhuma policy e sem nenhum grant de propósito.
