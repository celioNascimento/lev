-- Levia: compromissos dos filhos (docs/passagem-compromissos-dos-filhos.md, PR 2).
--
-- O que muda no banco:
--   1. TABELA NOVA quadro_compromisso_filhos: liga um compromisso a um ou mais filhos (aparece UMA vez na agenda dos adultos).
--      Não reaproveita "para_quem" (que é um adulto só). Sem filhos ligados, o compromisso é como sempre foi.
--   2. TABELA EXISTENTE ALTERADA: filho_fichas ganha a coluna compromissos_liberados (boolean, padrão false), o interruptor dos pais,
--      por filho, como saude_liberada. As linhas que já existem ficam "false" (nada muda para elas). Sem regra automática por idade.
--   3. FUNÇÃO EXISTENTE REESCRITA: posso_ver_compromisso(uuid) (create or replace, mesma assinatura e mesmas permissões).
--      Para compromisso SEM filhos ligados o corpo é idêntico ao de antes (mesma regra, linha por linha).
--      Para compromisso COM filhos: adulto da casa vê (2º fator, via sou_da_casa/meu_papel_na_casa); filho só vê se os pais liberaram
--      a ficha dele E ele é um dos filhos do compromisso; tablet e qualquer outro papel nunca veem.
--   4. Um gatilho que confere, na gravação, que o filho ligado é mesmo "filho" da MESMA casa do compromisso e que o compromisso é
--      "só adultos" e não "para todos" (ninguém é convidado nem responde Vou / Não vou).
--
-- Proteção:
--   - quadro_compromisso_filhos: RLS ligado. Lê: adulto da casa que enxerga o compromisso (vê todos os filhos ligados); o filho enxerga
--     só a própria linha, e só se enxerga o compromisso (liberação). Gravação: nenhuma política = só o servidor (chave de serviço),
--     depois de conferir que quem pede é adulto.
--   - Custo previsto e categoria continuam em quadro_compromisso_custos (só adulto com 2º fator lê): nada muda ali.
--   - Some junto quando o compromisso é apagado, quando o filho sai da casa (on delete cascade a partir de casa_membros) ou a casa é apagada.
--     Se TODOS os filhos ligados saírem, o compromisso vira "só adultos" sem convidados: só quem criou o enxerga (nada vaza).
--   - O Muse (Meta) lê pela chave de serviço no servidor: fica fora por filtro no código (PR 3), não por RLS.
--
-- Privacidade: dado de menor (LGPD art. 14) e, em consulta, possivelmente de saúde no título (art. 11). Entra no inventário e na
-- exportação/exclusão na PR 6.

alter table public.filho_fichas
  add column compromissos_liberados boolean not null default false;

create table public.quadro_compromisso_filhos (
  compromisso_id uuid not null references public.quadro_compromissos (id) on delete cascade,
  casa_id uuid not null,
  filho_id uuid not null,
  criado_em timestamptz not null default now(),
  primary key (compromisso_id, filho_id),
  foreign key (casa_id, filho_id) references public.casa_membros (casa_id, user_id) on delete cascade
);

create index quadro_compromisso_filhos_casa_idx on public.quadro_compromisso_filhos (casa_id);
create index quadro_compromisso_filhos_filho_idx on public.quadro_compromisso_filhos (filho_id);

alter table public.quadro_compromisso_filhos enable row level security;

revoke all on public.quadro_compromisso_filhos from anon, authenticated;
grant select on public.quadro_compromisso_filhos to authenticated;

-- Confere na gravação: o ligado é "filho" da mesma casa do compromisso e o compromisso é só de adultos, sem convite para todos.
create function public.quadro_compromisso_filhos_confere()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1
    from public.quadro_compromissos c
   where c.id = new.compromisso_id and c.casa_id = new.casa_id and c.so_adultos and not c.para_todos;
  if not found then
    raise exception 'Compromisso de filhos precisa ser da mesma casa, só para adultos e sem convite para todos' using errcode = '23514';
  end if;
  perform 1
    from public.casa_membros m
   where m.casa_id = new.casa_id and m.user_id = new.filho_id and m.papel = 'filho';
  if not found then
    raise exception 'Só filho da casa pode ser ligado ao compromisso' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.quadro_compromisso_filhos_confere() from public, anon, authenticated;

create trigger quadro_compromisso_filhos_confere
  before insert or update on public.quadro_compromisso_filhos
  for each row execute function public.quadro_compromisso_filhos_confere();

-- Quem pode ver um compromisso. Sem filhos ligados: a regra de antes, sem mudança. Com filhos ligados: adulto da casa; o filho só com a
-- liberação dos pais e só os compromissos dele.
create or replace function public.posso_ver_compromisso(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.quadro_compromissos c
     where c.id = p_id
       and public.sou_da_casa(c.casa_id)
       and case
         when exists (select 1 from public.quadro_compromisso_filhos f where f.compromisso_id = c.id) then
           public.meu_papel_na_casa(c.casa_id) = 'adulto'
           or exists (
             select 1
               from public.quadro_compromisso_filhos f
               join public.filho_fichas ficha on ficha.casa_id = f.casa_id and ficha.user_id = f.filho_id
              where f.compromisso_id = c.id
                and f.filho_id = (select auth.uid())
                and ficha.compromissos_liberados
           )
         else
           (not c.so_adultos or public.meu_papel_na_casa(c.casa_id) = 'adulto')
           and (
             c.criado_por = (select auth.uid())
             or c.para_todos
             or exists (select 1 from public.quadro_convites v where v.compromisso_id = c.id and v.user_id = (select auth.uid()))
           )
       end
  );
$$;

revoke all on function public.posso_ver_compromisso(uuid) from public, anon;
grant execute on function public.posso_ver_compromisso(uuid) to authenticated;

-- Adulto (com 2º fator) que enxerga o compromisso vê todos os filhos ligados; o filho vê só a própria linha.
create policy quadro_compromisso_filhos_ver on public.quadro_compromisso_filhos
  for select to authenticated
  using (
    (select public.sou_da_casa(casa_id))
    and (select public.posso_ver_compromisso(compromisso_id))
    and ((select public.meu_papel_na_casa(casa_id)) = 'adulto' or filho_id = (select auth.uid()))
  );
