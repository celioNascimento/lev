-- Levia: custo previsto no compromisso (docs/passagem-muse-orcamento.md, PR 3).
--
-- O que muda no banco: SÓ UMA TABELA NOVA, quadro_compromisso_custos. Nenhuma tabela existente é alterada e nenhum dado existente é lido ou mexido.
--
-- Por que uma tabela à parte e não colunas em quadro_compromissos: o compromisso é visível para a família toda (filhos e tablet inclusive) e filho
-- não vê o dinheiro da casa. O RLS de quadro_compromissos deixa filho ler a linha inteira; por isso o custo mora aqui, onde só adulto com
-- segundo fator lê (mesma regra das tabelas de dinheiro: sou_membro_da_casa).
--
-- Um custo por compromisso (chave = compromisso_id). Em compromisso que se repete, o valor vale POR OCORRÊNCIA (decisão do Célio, 12/12).
-- Categoria = nome do grupo de orçamento (texto livre da pessoa, como em orcamentos). Valor com categoria obrigatória: sem categoria o Levia
-- não calcula o impacto no orçamento.
--
-- Leitura pelo banco (RLS): adulto com 2º fator que também enxerga o compromisso (posso_ver_compromisso: criou, foi convidado ou é da casa toda;
-- "só adultos" não muda nada aqui, pois só adulto lê). Gravação só pelo servidor, depois de conferir o papel adulto (anon e authenticated sem escrita).
-- Apagar o compromisso, a casa ou o dono leva o custo junto (on delete cascade).
--
-- LGPD: dado financeiro da casa, sem dado de terceiros além do que já está no título do compromisso. Entra na exportação "Meus dados" e no inventário.

create table public.quadro_compromisso_custos (
  compromisso_id uuid primary key references public.quadro_compromissos (id) on delete cascade,
  casa_id uuid not null references public.casas (id) on delete cascade,
  valor numeric(12, 2) not null check (valor >= 0 and valor <= 999999999.99),
  categoria text not null check (char_length(categoria) between 1 and 80),
  atualizado_em timestamptz not null default now()
);

create index quadro_compromisso_custos_casa_id_idx on public.quadro_compromisso_custos (casa_id);

alter table public.quadro_compromisso_custos enable row level security;

revoke all on public.quadro_compromisso_custos from anon, authenticated;
grant select on public.quadro_compromisso_custos to authenticated;

create policy quadro_compromisso_custos_ver on public.quadro_compromisso_custos
  for select to authenticated
  using (
    (select public.sou_membro_da_casa(casa_id))
    and (select public.posso_ver_compromisso(compromisso_id))
  );
