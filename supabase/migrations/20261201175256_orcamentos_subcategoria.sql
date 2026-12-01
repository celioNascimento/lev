-- Lev: teto mensal por subcategoria (ex.: grupo "Casa e contas", sub "Condomínio"), ao lado do teto por categoria.
-- Só acrescenta uma tabela nova; nada que já existe é alterado, apagado ou reescrito.
-- Leitura só para membros da casa (com segundo fator). Escrita apenas pelo servidor, depois de conferir quem está logado.

create table public.orcamentos_subcategoria (
  casa_id uuid not null references public.casas (id) on delete cascade,
  grupo text not null check (length(btrim(grupo)) between 1 and 40),
  sub text not null check (length(btrim(sub)) between 1 and 40),
  teto numeric(16, 2) not null check (teto > 0),
  atualizado_em timestamptz not null default now(),
  primary key (casa_id, grupo, sub)
);

alter table public.orcamentos_subcategoria enable row level security;
revoke all on public.orcamentos_subcategoria from anon, authenticated;
grant select on public.orcamentos_subcategoria to authenticated;
create policy orcamentos_subcategoria_ver_da_minha_casa on public.orcamentos_subcategoria
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
