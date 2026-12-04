-- Lev: papel de cada membro da casa (docs/passagem-quadro-da-familia.md, PR 0).
--   adulto  = o que todo membro é hoje: enxerga tudo da casa (dinheiro, projetos, cofre) e o Quadro da Família.
--   filho   = enxerga só o Quadro da Família (compromissos, compras, tarefas, lembretes) e cria os próprios pedidos.
--   quadro  = o login do tablet fixo em casa: só lê o que é de todos no Quadro.
-- Nada existente muda: todo membro de hoje continua adulto (coluna com padrão 'adulto').
--
-- Como a proteção funciona: sou_membro_da_casa(...) passa a exigir papel adulto. Como TODA tabela de dinheiro, projetos, contas a
-- pagar, cofre etc. já usa essa função nas políticas, filho e quadro deixam de ler qualquer uma delas, de uma vez só, no banco.
-- O Quadro usa as funções novas (sou_da_casa, meu_papel_na_casa, casas_do_quadro, membros_do_quadro), que aceitam qualquer papel.

alter table public.casa_membros
  add column papel text not null default 'adulto' check (papel in ('adulto', 'filho', 'quadro'));

-- Qualquer papel, com segundo fator. Para as tabelas do Quadro.
create function public.sou_da_casa(p_casa_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.jwt() ->> 'aal') = 'aal2'
     and exists (
       select 1
         from public.casa_membros m
        where m.casa_id = p_casa_id
          and m.user_id = (select auth.uid())
     );
$$;

revoke all on function public.sou_da_casa(uuid) from public, anon;
grant execute on function public.sou_da_casa(uuid) to authenticated;

-- Só adulto (com segundo fator). Mesmo nome de antes: todas as políticas existentes herdam a exigência.
create or replace function public.sou_membro_da_casa(p_casa_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.jwt() ->> 'aal') = 'aal2'
     and exists (
       select 1
         from public.casa_membros m
        where m.casa_id = p_casa_id
          and m.user_id = (select auth.uid())
          and m.papel = 'adulto'
     );
$$;

-- O papel de quem está logado numa casa (nulo se não é membro ou não passou pelo segundo fator).
create function public.meu_papel_na_casa(p_casa_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.papel
    from public.casa_membros m
   where m.casa_id = p_casa_id
     and m.user_id = (select auth.uid())
     and (select auth.jwt() ->> 'aal') = 'aal2';
$$;

revoke all on function public.meu_papel_na_casa(uuid) from public, anon;
grant execute on function public.meu_papel_na_casa(uuid) to authenticated;

-- As famílias da pessoa, com o papel dela em cada uma (filho e quadro não enxergam a tabela casas).
create function public.casas_do_quadro()
returns table (casa_id uuid, papel text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.casa_id, m.papel
    from public.casa_membros m
    join public.casas c on c.id = m.casa_id and c.tipo = 'familia'
   where m.user_id = (select auth.uid())
     and (select auth.jwt() ->> 'aal') = 'aal2';
$$;

revoke all on function public.casas_do_quadro() from public, anon;
grant execute on function public.casas_do_quadro() to authenticated;

-- Quem divide a casa, com nome e papel, para qualquer papel (convidar, atribuir tarefa). Só responde a membro com segundo fator.
create function public.membros_do_quadro(p_casa uuid)
returns table (user_id uuid, nome text, papel text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, p.nome, m.papel
    from public.casa_membros m
    left join public.perfis_pessoa p on p.user_id = m.user_id
   where m.casa_id = p_casa
     and public.sou_da_casa(p_casa)
   order by m.criado_em;
$$;

revoke all on function public.membros_do_quadro(uuid) from public, anon;
grant execute on function public.membros_do_quadro(uuid) to authenticated;

-- Filho e quadro só existem na casa da família (a pessoal é só do dono, que é sempre adulto).
create function public.papel_so_na_familia()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.papel <> 'adulto' and exists (select 1 from public.casas c where c.id = new.casa_id and c.tipo <> 'familia') then
    raise exception 'Filho e quadro só entram numa casa de família'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function public.papel_so_na_familia() from public, anon, authenticated;

create trigger casa_membros_papel_so_na_familia
  before insert or update on public.casa_membros
  for each row execute function public.papel_so_na_familia();

-- A casa pessoal nasce só para adulto (filho e quadro não têm espaço "Meu").
create or replace function public.criar_pessoal_ao_entrar_na_familia()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.papel = 'adulto'
     and exists (select 1 from public.casas c where c.id = new.casa_id and c.tipo = 'familia') then
    perform public.criar_casa_pessoal(new.user_id);
  end if;
  return new;
end;
$$;

-- O cofre é só de adultos: quem não é adulto não aparece na lista de quem pode ser liberado.
create or replace function public.cofre_membros(p_casa uuid)
returns table (user_id uuid, nome text, chave_publica text, liberado boolean, sou_eu boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id,
         p.nome,
         cp.chave_publica,
         exists (select 1 from public.cofre_chave_casa k where k.casa_id = p_casa and k.user_id = m.user_id),
         m.user_id = (select auth.uid())
    from public.casa_membros m
    join public.casas c on c.id = m.casa_id and c.tipo = 'familia'
    left join public.perfis_pessoa p on p.user_id = m.user_id
    left join public.cofre_perfis cp on cp.user_id = m.user_id
   where m.casa_id = p_casa
     and m.papel = 'adulto'
     and public.sou_membro_da_casa(p_casa)
     and (select auth.jwt() ->> 'aal') = 'aal2'
   order by m.criado_em;
$$;
