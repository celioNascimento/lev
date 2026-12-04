-- Teste das tarefas do Quadro. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261204230000.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   adulto_ve=1 filho_ve=1 outro_filho_ve=1 quadro_ve=1 adulto_aal1_ve(esperado 0)=0 estranho_ve(esperado 0)=0
--   escrita_pelo_navegador=negada titulo_vazio=negado conferida_sem_feita=negado segunda_tarefa_seguinte=negada

do $$
declare
  v_familia uuid; v_adulto uuid := gen_random_uuid(); v_filho uuid := gen_random_uuid(); v_filho2 uuid := gen_random_uuid();
  v_quadro uuid := gen_random_uuid(); v_estranho uuid := gen_random_uuid(); v_tarefa uuid;
  a int; f int; f2 int; q int; a1 int; e int; escrita text; vazio text; sem_feita text; seguinte text;
begin
  select c.id into v_familia from public.casas c where c.tipo = 'familia' limit 1;
  insert into auth.users (id, aud, role, email) values (v_adulto, 'authenticated', 'authenticated', 'teste-tarefas-adulto@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_filho, 'authenticated', 'authenticated', 'teste-tarefas-filho@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_filho2, 'authenticated', 'authenticated', 'teste-tarefas-filho2@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_quadro, 'authenticated', 'authenticated', 'teste-tarefas-quadro@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_estranho, 'authenticated', 'authenticated', 'teste-tarefas-estranho@example.invalid');
  insert into public.casa_membros (casa_id, user_id) values (v_familia, v_adulto);
  insert into public.casa_membros (casa_id, user_id, papel) values (v_familia, v_filho, 'filho');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_familia, v_filho2, 'filho');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_familia, v_quadro, 'quadro');

  insert into public.quadro_tarefas (casa_id, responsavel_id, criado_por, titulo, materia, prazo, repete_semanal)
    values (v_familia, v_filho, v_adulto, 'Dever teste', 'Matemática', current_date + 3, true) returning id into v_tarefa;

  begin
    insert into public.quadro_tarefas (casa_id, responsavel_id, titulo, prazo) values (v_familia, v_filho, '', current_date);
    vazio := 'PERMITIDO (ruim)';
  exception when check_violation then vazio := 'negado';
  end;
  begin
    insert into public.quadro_tarefas (casa_id, responsavel_id, titulo, prazo, conferida_em) values (v_familia, v_filho, 'Sem feita', current_date, now());
    sem_feita := 'PERMITIDO (ruim)';
  exception when check_violation then sem_feita := 'negado';
  end;
  insert into public.quadro_tarefas (casa_id, responsavel_id, titulo, prazo, origem_id) values (v_familia, v_filho, 'Dever teste', current_date + 10, v_tarefa);
  begin
    insert into public.quadro_tarefas (casa_id, responsavel_id, titulo, prazo, origem_id) values (v_familia, v_filho, 'Dever teste', current_date + 10, v_tarefa);
    seguinte := 'PERMITIDA (ruim)';
  exception when unique_violation then seguinte := 'negada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into a from public.quadro_tarefas where casa_id = v_familia and titulo = 'Dever teste' and origem_id is null;
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into a1 from public.quadro_tarefas where casa_id = v_familia;
  perform set_config('request.jwt.claims', json_build_object('sub', v_filho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into f from public.quadro_tarefas where casa_id = v_familia and titulo = 'Dever teste' and origem_id is null;
  begin
    insert into public.quadro_tarefas (casa_id, responsavel_id, titulo, prazo) values (v_familia, v_filho, 'Direto do navegador', current_date);
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', v_filho2, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into f2 from public.quadro_tarefas where casa_id = v_familia and titulo = 'Dever teste' and origem_id is null;
  perform set_config('request.jwt.claims', json_build_object('sub', v_quadro, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into q from public.quadro_tarefas where casa_id = v_familia and titulo = 'Dever teste' and origem_id is null;
  perform set_config('request.jwt.claims', json_build_object('sub', v_estranho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into e from public.quadro_tarefas where casa_id = v_familia;
  execute 'reset role';

  raise exception 'RESULTADO adulto_ve=% filho_ve=% outro_filho_ve=% quadro_ve=% adulto_aal1_ve(esperado 0)=% estranho_ve(esperado 0)=% escrita_pelo_navegador=% titulo_vazio=% conferida_sem_feita=% segunda_tarefa_seguinte=%', a, f, f2, q, a1, e, escrita, vazio, sem_feita, seguinte;
end
$$;
