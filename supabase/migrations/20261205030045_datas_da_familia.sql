-- Lev: datas da família (docs/passagem-datas-da-familia.md, PR 1). Aniversário de cada pessoa e aniversário de casamento.
-- Só ACRESCENTA: três colunas nulas em perfis_pessoa, uma tabela nova e uma função de leitura. Nenhum dado existente é tocado ou apagado.
--  - perfis_pessoa.nasc_dia / nasc_mes / nasc_ano: dia e mês andam juntos (os dois ou nenhum); o ano é opcional e só vale com dia e mês.
--    A leitura direta continua só da própria pessoa (RLS que já existia). Quem grava é o servidor (a própria pessoa, ou um adulto
--    autorizado a gerir a família, no caso do filho).
--  - datas_da_familia(casa): o que a família enxerga das datas dos membros. Devolve só nome, papel, dia e mês de quem tem data. O ANO só
--    chega para adulto: filho e tablet recebem nulo (a idade não precisa aparecer para eles). Só responde a quem é da casa (adulto ou filho
--    com 2º fator, ou o tablet da família) e só para casa de família.
--  - casa_datas: datas da casa, não de uma pessoa (hoje só o aniversário de casamento). Leitura só de adulto com 2º fator
--    (sou_membro_da_casa), como o dinheiro; escrita só pelo servidor. Uma data de cada tipo por casa.
-- A pessoa que atualizou vira nula se o login for apagado (set null); a data em si pertence à casa.

alter table public.perfis_pessoa
  add column nasc_dia smallint,
  add column nasc_mes smallint,
  add column nasc_ano smallint,
  add constraint perfis_pessoa_nasc_dia_e_mes check (
    (nasc_dia is null) = (nasc_mes is null)
    and (
      nasc_dia is null
      or (
        nasc_mes between 1 and 12
        and nasc_dia between 1 and (case nasc_mes when 2 then 29 when 4 then 30 when 6 then 30 when 9 then 30 when 11 then 30 else 31 end)
      )
    )
  ),
  add constraint perfis_pessoa_nasc_ano check (
    nasc_ano is null
    or (
      nasc_dia is not null
      and nasc_ano between 1900 and 2200
      and (nasc_mes <> 2 or nasc_dia <= 28 or (nasc_ano % 4 = 0 and (nasc_ano % 100 <> 0 or nasc_ano % 400 = 0)))
    )
  );

create function public.datas_da_familia(p_casa uuid)
returns table (user_id uuid, nome text, papel text, nasc_dia smallint, nasc_mes smallint, nasc_ano smallint)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id,
         p.nome,
         m.papel,
         p.nasc_dia,
         p.nasc_mes,
         case when public.meu_papel_na_casa(p_casa) = 'adulto' then p.nasc_ano end
    from public.casa_membros m
    join public.perfis_pessoa p on p.user_id = m.user_id
    join public.casas c on c.id = m.casa_id
   where m.casa_id = p_casa
     and c.tipo = 'familia'
     and m.papel in ('adulto', 'filho')
     and p.nasc_dia is not null
     and public.sou_da_casa(p_casa)
   order by p.nasc_mes, p.nasc_dia, p.nome;
$$;

revoke all on function public.datas_da_familia(uuid) from public, anon;
grant execute on function public.datas_da_familia(uuid) to authenticated;

create table public.casa_datas (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  tipo text not null check (tipo in ('casamento')),
  dia smallint not null check (dia between 1 and 31),
  mes smallint not null check (mes between 1 and 12),
  ano smallint check (ano is null or ano between 1900 and 2200),
  atualizado_por uuid references auth.users (id) on delete set null,
  atualizado_em timestamptz not null default now(),
  constraint casa_datas_dia_do_mes check (dia <= (case mes when 2 then 29 when 4 then 30 when 6 then 30 when 9 then 30 when 11 then 30 else 31 end)),
  constraint casa_datas_29_de_fevereiro check (ano is null or mes <> 2 or dia <= 28 or (ano % 4 = 0 and (ano % 100 <> 0 or ano % 400 = 0))),
  constraint casa_datas_uma_por_tipo unique (casa_id, tipo)
);

alter table public.casa_datas enable row level security;

revoke all on public.casa_datas from anon, authenticated;
grant select on public.casa_datas to authenticated;

create policy casa_datas_ver_da_minha_casa on public.casa_datas
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
