-- Lev: links de referência dentro de cada item do projeto (ex.: dois modelos de piso que agradaram, com preço opcional).
-- Só acrescenta uma tabela nova. Nada existente é apagado nem reescrito.
--  - projeto_item_links: título, endereço (só http/https) e preço opcional. Apagar o item ou o projeto apaga os links.
-- O preço do link é só referência: não entra sozinho no previsto do projeto.

create table public.projeto_item_links (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  item_id uuid not null references public.projeto_itens (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 80),
  url text not null check (char_length(url) <= 500 and url ~* '^https?://\S+$'),
  preco numeric(12, 2) check (preco is null or preco > 0),
  criada_em timestamptz not null default now()
);

create index projeto_item_links_casa_id_idx on public.projeto_item_links (casa_id);
create index projeto_item_links_item_id_idx on public.projeto_item_links (item_id);

alter table public.projeto_item_links enable row level security;
revoke all on public.projeto_item_links from anon, authenticated;
grant select on public.projeto_item_links to authenticated;

create policy projeto_item_links_ver_da_minha_casa on public.projeto_item_links
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
