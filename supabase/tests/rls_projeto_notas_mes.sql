-- Teste de acesso (RLS) e regras do plano mensal. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration projeto_plano_mensal.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membro_aal2=1 membro_aal1=0 estranho_aal2=0 anon_erro(-2)=-2 escrita_membro=negada: ...
--   mes_invalido=negada nota_vazia=negada nota_1001=negada mes_repetido=negada obs_2000=ok obs_2001=negada apagar_projeto_leva_notas=0

do $$
declare
  v_casa uuid; v_user uuid; v_proj uuid;
  n_aal2 int; n_aal1 int; n_estranho int; n_anon int; n_notas int;
  escrita text; mes_inv text; nota_vazia text; nota_longa text; mes_rep text; obs_ok text; obs_longa text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  insert into public.projetos (casa_id, nome, tipo) values (v_casa, 'Teste plano', 'obra') returning id into v_proj;
  insert into public.projeto_notas_mes (casa_id, projeto_id, mes, nota) values (v_casa, v_proj, '2027-01', 'Comprar o piso');

  begin
    insert into public.projeto_notas_mes (casa_id, projeto_id, mes, nota) values (v_casa, v_proj, '2027-13', 'x');
    mes_inv := 'PERMITIDA (ruim)';
  exception when check_violation then mes_inv := 'negada';
  end;
  begin
    insert into public.projeto_notas_mes (casa_id, projeto_id, mes, nota) values (v_casa, v_proj, '2027-02', '');
    nota_vazia := 'PERMITIDA (ruim)';
  exception when check_violation then nota_vazia := 'negada';
  end;
  begin
    insert into public.projeto_notas_mes (casa_id, projeto_id, mes, nota) values (v_casa, v_proj, '2027-03', repeat('x', 1001));
    nota_longa := 'PERMITIDA (ruim)';
  exception when check_violation then nota_longa := 'negada';
  end;
  begin
    insert into public.projeto_notas_mes (casa_id, projeto_id, mes, nota) values (v_casa, v_proj, '2027-01', 'repetida');
    mes_rep := 'PERMITIDA (ruim)';
  exception when unique_violation then mes_rep := 'negada';
  end;
  begin
    update public.projetos set observacao = repeat('x', 2000) where id = v_proj;
    obs_ok := 'ok';
  exception when check_violation then obs_ok := 'NEGADA (ruim)';
  end;
  begin
    update public.projetos set observacao = repeat('x', 2001) where id = v_proj;
    obs_longa := 'PERMITIDA (ruim)';
  exception when check_violation then obs_longa := 'negada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_aal2 from public.projeto_notas_mes;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.projeto_notas_mes;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.projeto_notas_mes;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.projeto_notas_mes (casa_id, projeto_id, mes, nota) values (v_casa, v_proj, '2027-05', 'Pelo navegador');
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.projeto_notas_mes;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';

  delete from public.projetos where id = v_proj;
  select count(*) into n_notas from public.projeto_notas_mes where projeto_id = v_proj;

  raise exception 'RESULTADO membro_aal2=% membro_aal1=% estranho_aal2=% anon_erro(-2)=% escrita_membro=% mes_invalido=% nota_vazia=% nota_1001=% mes_repetido=% obs_2000=% obs_2001=% apagar_projeto_leva_notas=%', n_aal2, n_aal1, n_estranho, n_anon, escrita, mes_inv, nota_vazia, nota_longa, mes_rep, obs_ok, obs_longa, n_notas;
end
$$;
