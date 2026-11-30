-- Lev: plano mês a mês do projeto + observação do projeto maior.
-- Não apaga nem reescreve dados:
--  1) projetos.observacao: o limite sobe de 500 para 2000 letras (só afrouxa a regra; nenhuma linha muda).
--  2) projeto_notas_mes (nova): uma nota livre por projeto e mês (ex.: "comprar o piso e chamar o pedreiro").
--     Apagar o projeto apaga as notas. Um mês pode ter só nota, sem valor previsto.

alter table public.projetos drop constraint projetos_observacao_check;
alter table public.projetos add constraint projetos_observacao_check
  check (observacao is null or char_length(observacao) <= 2000);

create table public.projeto_notas_mes (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  projeto_id uuid not null references public.projetos (id) on delete cascade,
  mes text not null check (mes ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  nota text not null check (char_length(nota) between 1 and 1000),
  atualizada_em timestamptz not null default now(),
  unique (projeto_id, mes)
);

create index projeto_notas_mes_casa_id_idx on public.projeto_notas_mes (casa_id);

alter table public.projeto_notas_mes enable row level security;
revoke all on public.projeto_notas_mes from anon, authenticated;
grant select on public.projeto_notas_mes to authenticated;

create policy projeto_notas_mes_ver_da_minha_casa on public.projeto_notas_mes
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
