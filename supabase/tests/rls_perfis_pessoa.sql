-- Teste de acesso (RLS) de perfis_pessoa e da função membros_da_casa.
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration 20261204000000_perfis_pessoa.
-- Precisa de uma casa FAMÍLIA com 2 ou mais membros. Termina com um erro DE PROPÓSITO, que desfaz tudo (nada fica gravado). Esperado:
--   proprio_aal2=1 | proprio_aal1=0 | do_outro=0 | estranho=0 | membros_pelo_membro=2 | membros_nome_do_outro=Fulano | membros_aal1=0
--   membros_estranho=0 | escrita_membro=negada | anon_erro(-2)=-2 | nome_vazio=negado | nome_longo=negado | preferencias_nao_objeto=negado
--   preferencias_grandes=negado

do $$
declare
  v_casa uuid; v_a uuid; v_b uuid;
  n_proprio int; n_aal1 int; n_outro int; n_estranho int; n_membros int; n_membros_aal1 int; n_membros_estranho int; n_anon int;
  v_nome_b text;
  escrita text; vazio text; longo text; pref text; grande text;
begin
  select m.casa_id into v_casa
    from public.casa_membros m join public.casas c on c.id = m.casa_id
   where c.tipo = 'familia'
   group by m.casa_id having count(*) >= 2 limit 1;
  if v_casa is null then
    raise exception 'RESULTADO precisa de uma casa família com 2 ou mais membros para testar.';
  end if;
  select user_id into v_a from public.casa_membros where casa_id = v_casa order by criado_em limit 1;
  select user_id into v_b from public.casa_membros where casa_id = v_casa and user_id <> v_a order by criado_em limit 1;

  -- Cada um com o seu perfil (as preferências do B são privadas: só o nome aparece para os outros).
  delete from public.perfis_pessoa where user_id in (v_a, v_b);
  insert into public.perfis_pessoa (user_id, nome, preferencias) values (v_a, 'Pessoa A', '{"tema":"claro"}'), (v_b, 'Fulano', '{"segredo":"so-do-fulano"}');

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_proprio from public.perfis_pessoa;                 -- só a própria linha
  select count(*) into n_outro from public.perfis_pessoa where user_id = v_b; -- a do outro, não
  select count(*) into n_membros from public.membros_da_casa(v_casa);
  select nome into v_nome_b from public.membros_da_casa(v_casa) where user_id = v_b;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.perfis_pessoa;
  select count(*) into n_membros_aal1 from public.membros_da_casa(v_casa);
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.perfis_pessoa;
  select count(*) into n_membros_estranho from public.membros_da_casa(v_casa);
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    update public.perfis_pessoa set nome = 'Hackeado' where user_id = v_a;
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada';
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.perfis_pessoa;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';

  -- Restrições da tabela (como dono do banco, para provar que o próprio banco recusa).
  begin
    update public.perfis_pessoa set nome = '   ' where user_id = v_a;
    vazio := 'PERMITIDO (ruim)';
  exception when others then vazio := 'negado';
  end;
  begin
    update public.perfis_pessoa set nome = repeat('x', 31) where user_id = v_a;
    longo := 'PERMITIDO (ruim)';
  exception when others then longo := 'negado';
  end;
  begin
    update public.perfis_pessoa set preferencias = '[1,2]'::jsonb where user_id = v_a;
    pref := 'PERMITIDO (ruim)';
  exception when others then pref := 'negado';
  end;
  begin
    update public.perfis_pessoa set preferencias = jsonb_build_object('x', repeat('y', 20000)) where user_id = v_a;
    grande := 'PERMITIDO (ruim)';
  exception when others then grande := 'negado';
  end;

  raise exception 'RESULTADO proprio_aal2=% (1) proprio_aal1=% (0) do_outro=% (0) estranho=% (0) membros_pelo_membro=% (2) membros_nome_do_outro=% (Fulano) membros_aal1=% (0) membros_estranho=% (0) escrita_membro=% anon_erro(-2)=% nome_vazio=% nome_longo=% preferencias_nao_objeto=% preferencias_grandes=%',
    n_proprio, n_aal1, n_outro, n_estranho, n_membros, v_nome_b, n_membros_aal1, n_membros_estranho, escrita, n_anon, vazio, longo, pref, grande;
end
$$;
