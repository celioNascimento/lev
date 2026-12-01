-- Lev: o espaço pessoal de cada pessoa (passo 2, parte 1B de docs/passagem-familia.md).
--   * cria a casa pessoal de cada membro atual de uma casa de família;
--   * e, daqui para frente, cria sozinha a pessoal de quem entrar numa família.
-- Não mexe em nenhum dado existente: a casa pessoal nasce vazia. Pode ser repetida sem estragar (uma por pessoa).
-- Só aplicar com a leitura por espaço no ar (partes 3a e 3b), senão o pessoal apareceria misturado nas telas.

-- Cria (se ainda não existe) a casa pessoal de uma pessoa e a põe como membro dela. Devolve o id da casa.
create function public.criar_casa_pessoal(p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_casa uuid;
begin
  select c.id into v_casa from public.casas c where c.tipo = 'pessoal' and c.dono_id = p_user_id;
  if v_casa is null then
    insert into public.casas (nome, tipo, dono_id) values ('Pessoal', 'pessoal', p_user_id) returning id into v_casa;
  end if;
  insert into public.casa_membros (casa_id, user_id) values (v_casa, p_user_id) on conflict do nothing;
  return v_casa;
end;
$$;

revoke all on function public.criar_casa_pessoal(uuid) from public, anon, authenticated;

-- Quem entra numa casa de família ganha a sua pessoal. A entrada na própria casa pessoal não dispara nada (evita laço).
create function public.criar_pessoal_ao_entrar_na_familia()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.casas c where c.id = new.casa_id and c.tipo = 'familia') then
    perform public.criar_casa_pessoal(new.user_id);
  end if;
  return new;
end;
$$;

revoke all on function public.criar_pessoal_ao_entrar_na_familia() from public, anon, authenticated;

create trigger casa_membros_cria_pessoal
  after insert on public.casa_membros
  for each row execute function public.criar_pessoal_ao_entrar_na_familia();

-- Quem já é membro de uma família hoje.
select public.criar_casa_pessoal(m.user_id)
  from (
    select distinct cm.user_id
      from public.casa_membros cm
      join public.casas c on c.id = cm.casa_id
     where c.tipo = 'familia'
  ) m;
