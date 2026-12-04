-- Lev: linhas da tela de Orçamentos que a pessoa excluiu da lista (categoria ou subcategoria).
-- As linhas vêm das categorias e das médias, então só "apagar o teto" faria a linha voltar sozinha: aqui fica guardado que ela foi excluída.
-- Só acrescenta uma tabela nova; nada que já existe é alterado, apagado ou reescrito.
-- `sub` vazio ('') = a categoria inteira (com as subcategorias dela). Leitura só para membros da casa (com segundo fator);
-- escrita apenas pelo servidor, depois de conferir quem está logado.

create table public.orcamentos_excluidos (
  casa_id uuid not null references public.casas (id) on delete cascade,
  grupo text not null check (length(btrim(grupo)) between 1 and 40),
  sub text not null default '' check (length(sub) <= 40),
  excluido_em timestamptz not null default now(),
  primary key (casa_id, grupo, sub)
);

alter table public.orcamentos_excluidos enable row level security;
revoke all on public.orcamentos_excluidos from anon, authenticated;
grant select on public.orcamentos_excluidos to authenticated;
create policy orcamentos_excluidos_ver_da_minha_casa on public.orcamentos_excluidos
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
