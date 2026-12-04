-- Teste dos lembretes do Quadro. Rode em HOMOLOGAÇÃO, depois da migration 20261204250000.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   adulto_ve=3 filho_ve=2 outro_filho_ve=1 tablet_ve=1 adulto_aal1_ve(esperado 0)=0 estranho_ve(esperado 0)=0
--   escrita_pelo_navegador=negada titulo_vazio=negado repeticao_invalida=negada

do $$
declare
  v_familia uuid; v_adulto uuid := gen_random_uuid(); v_filho uuid := gen_random_uuid(); v_filho2 uuid := gen_random_uuid();
  v_quadro uuid := gen_random_uuid(); v_estranho uuid := gen_random_uuid();
  ad int; f int; f2 int; q int; a1 int; e int; escrita text; vazio text; repeticao text;
begin
  select c.id into v_familia from public.casas c where c.tipo = 'familia' limit 1;
  insert into auth.users (id, aud, role, email) values (v_adulto, 'authenticated', 'authenticated', 'teste-lemb-adulto@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_filho, 'authenticated', 'authenticated', 'teste-lemb-filho@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_filho2, 'authenticated', 'authenticated', 'teste-lemb-filho2@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_quadro, 'authenticated', 'authenticated', 'teste-lemb-quadro@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_estranho, 'authenticated', 'authenticated', 'teste-lemb-estranho@example.invalid');
  insert into public.casa_membros (casa_id, user_id) values (v_familia, v_adulto);
  insert into public.casa_membros (casa_id, user_id, papel) values (v_familia, v_filho, 'filho');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_familia, v_filho2, 'filho');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_familia, v_quadro, 'quadro');

  insert into public.quadro_lembretes (casa_id, responsavel_id, criado_por, titulo, dia, ancora, da_familia) values (v_familia, v_adulto, v_adulto, 'Lemb fam teste', current_date, current_date, true);
  insert into public.quadro_lembretes (casa_id, responsavel_id, criado_por, titulo, dia, ancora) values (v_familia, v_filho, v_adulto, 'Lemb filho teste', current_date, current_date);
  insert into public.quadro_lembretes (casa_id, responsavel_id, criado_por, titulo, dia, ancora) values (v_familia, v_adulto, v_adulto, 'Lemb adulto teste', current_date, current_date);
  begin
    insert into public.quadro_lembretes (casa_id, responsavel_id, titulo, dia, ancora) values (v_familia, v_filho, '', current_date, current_date);
    vazio := 'PERMITIDO (ruim)';
  exception when check_violation then vazio := 'negado';
  end;
  begin
    insert into public.quadro_lembretes (casa_id, responsavel_id, titulo, dia, ancora, repete) values (v_familia, v_filho, 'x', current_date, current_date, 'diario');
    repeticao := 'PERMITIDA (ruim)';
  exception when check_violation then repeticao := 'negada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into ad from public.quadro_lembretes where casa_id = v_familia and titulo like 'Lemb % teste';
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into a1 from public.quadro_lembretes where casa_id = v_familia;
  perform set_config('request.jwt.claims', json_build_object('sub', v_filho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into f from public.quadro_lembretes where casa_id = v_familia and titulo like 'Lemb % teste';
  begin
    insert into public.quadro_lembretes (casa_id, responsavel_id, titulo, dia, ancora) values (v_familia, v_filho, 'Direto do navegador', current_date, current_date);
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', v_filho2, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into f2 from public.quadro_lembretes where casa_id = v_familia and titulo like 'Lemb % teste';
  perform set_config('request.jwt.claims', json_build_object('sub', v_quadro, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into q from public.quadro_lembretes where casa_id = v_familia and titulo like 'Lemb % teste';
  perform set_config('request.jwt.claims', json_build_object('sub', v_estranho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into e from public.quadro_lembretes where casa_id = v_familia;
  execute 'reset role';

  raise exception 'RESULTADO adulto_ve=% filho_ve=% outro_filho_ve=% tablet_ve=% adulto_aal1_ve(esperado 0)=% estranho_ve(esperado 0)=% escrita_pelo_navegador=% titulo_vazio=% repeticao_invalida=%', ad, f, f2, q, a1, e, escrita, vazio, repeticao;
end
$$;
