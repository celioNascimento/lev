-- Teste das tarefas privadas do Quadro. Rode em HOMOLOGAÇÃO, depois das migrations 20261204230000 e 20261204240000.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   dono_ve=2 adulto_ve=2 irmao_ve(esperado 1)=1 tablet_ve(esperado 1)=1 adulto_aal1_ve(esperado 0)=0 estranho_ve(esperado 0)=0

do $$
declare
  v_familia uuid; v_adulto uuid := gen_random_uuid(); v_filho uuid := gen_random_uuid(); v_filho2 uuid := gen_random_uuid();
  v_quadro uuid := gen_random_uuid(); v_estranho uuid := gen_random_uuid();
  dono int; ad int; irmao int; tablet int; a1 int; e int;
begin
  select c.id into v_familia from public.casas c where c.tipo = 'familia' limit 1;
  insert into auth.users (id, aud, role, email) values (v_adulto, 'authenticated', 'authenticated', 'teste-priv-adulto@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_filho, 'authenticated', 'authenticated', 'teste-priv-filho@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_filho2, 'authenticated', 'authenticated', 'teste-priv-filho2@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_quadro, 'authenticated', 'authenticated', 'teste-priv-quadro@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_estranho, 'authenticated', 'authenticated', 'teste-priv-estranho@example.invalid');
  insert into public.casa_membros (casa_id, user_id) values (v_familia, v_adulto);
  insert into public.casa_membros (casa_id, user_id, papel) values (v_familia, v_filho, 'filho');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_familia, v_filho2, 'filho');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_familia, v_quadro, 'quadro');
  insert into public.quadro_tarefas (casa_id, responsavel_id, titulo, prazo, privada) values (v_familia, v_filho, 'Priv teste', current_date, true);
  insert into public.quadro_tarefas (casa_id, responsavel_id, titulo, prazo, privada) values (v_familia, v_filho, 'Aberta teste', current_date, false);

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_filho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into dono from public.quadro_tarefas where casa_id = v_familia and titulo in ('Priv teste', 'Aberta teste');
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into ad from public.quadro_tarefas where casa_id = v_familia and titulo in ('Priv teste', 'Aberta teste');
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into a1 from public.quadro_tarefas where casa_id = v_familia;
  perform set_config('request.jwt.claims', json_build_object('sub', v_filho2, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into irmao from public.quadro_tarefas where casa_id = v_familia and titulo in ('Priv teste', 'Aberta teste');
  perform set_config('request.jwt.claims', json_build_object('sub', v_quadro, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into tablet from public.quadro_tarefas where casa_id = v_familia and titulo in ('Priv teste', 'Aberta teste');
  perform set_config('request.jwt.claims', json_build_object('sub', v_estranho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into e from public.quadro_tarefas where casa_id = v_familia;
  execute 'reset role';

  raise exception 'RESULTADO dono_ve=% adulto_ve=% irmao_ve(esperado 1)=% tablet_ve(esperado 1)=% adulto_aal1_ve(esperado 0)=% estranho_ve(esperado 0)=%', dono, ad, irmao, tablet, a1, e;
end
$$;
