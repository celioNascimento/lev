-- Teste da lista de compras do Quadro. Rode em HOMOLOGAÇÃO (SQL Editor), depois das migrations 20261204190000 e 20261204200000.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   adulto_ve=1 filho_ve=1 quadro_ve=1 adulto_aal1_ve(esperado 0)=0 estranho_ve(esperado 0)=0
--   escrita_pelo_navegador=negada nome_vazio=negado

do $$
declare
  v_familia uuid; v_adulto uuid := gen_random_uuid(); v_filho uuid := gen_random_uuid(); v_quadro uuid := gen_random_uuid(); v_estranho uuid := gen_random_uuid();
  a int; f int; q int; a1 int; e int; escrita text; vazio text;
begin
  select c.id into v_familia from public.casas c where c.tipo = 'familia' limit 1;
  insert into auth.users (id, aud, role, email) values (v_adulto, 'authenticated', 'authenticated', 'teste-compras-adulto@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_filho, 'authenticated', 'authenticated', 'teste-compras-filho@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_quadro, 'authenticated', 'authenticated', 'teste-compras-quadro@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_estranho, 'authenticated', 'authenticated', 'teste-compras-estranho@example.invalid');
  insert into public.casa_membros (casa_id, user_id) values (v_familia, v_adulto);
  insert into public.casa_membros (casa_id, user_id, papel) values (v_familia, v_filho, 'filho');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_familia, v_quadro, 'quadro');
  insert into public.quadro_compras (casa_id, nome, loja) values (v_familia, 'Leite teste', 'Mercado');
  begin
    insert into public.quadro_compras (casa_id, nome) values (v_familia, '');
    vazio := 'PERMITIDO (ruim)';
  exception when check_violation then vazio := 'negado';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into a from public.quadro_compras where casa_id = v_familia and nome = 'Leite teste';
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into a1 from public.quadro_compras where casa_id = v_familia;
  perform set_config('request.jwt.claims', json_build_object('sub', v_filho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into f from public.quadro_compras where casa_id = v_familia and nome = 'Leite teste';
  begin
    insert into public.quadro_compras (casa_id, nome) values (v_familia, 'Direto do navegador');
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', v_quadro, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into q from public.quadro_compras where casa_id = v_familia and nome = 'Leite teste';
  perform set_config('request.jwt.claims', json_build_object('sub', v_estranho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into e from public.quadro_compras where casa_id = v_familia;
  execute 'reset role';

  raise exception 'RESULTADO adulto_ve=% filho_ve=% quadro_ve=% adulto_aal1_ve(esperado 0)=% estranho_ve(esperado 0)=% escrita_pelo_navegador=% nome_vazio=%', a, f, q, a1, e, escrita, vazio;
end
$$;
