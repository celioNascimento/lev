-- Teste dos pedidos de permissão. Rode em HOMOLOGAÇÃO (SQL Editor), depois das migrations 20261204190000, 20261204210000 e 20261204220000.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   adulto=1 outro_adulto=1 filho_autor=1 outro_filho=0 tablet=0 estranho=0 adulto_aal1=0 vistos_adulto=1 vistos_filho=0 vistos_tablet=0 respostas_adulto=1 respostas_filho=0 escrita_pelo_navegador=negada situacao_invalida=negado

do $$
declare
  v_f uuid; a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); f uuid := gen_random_uuid(); g uuid := gen_random_uuid(); q uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  p uuid;
  pa int; pb int; pf int; pg int; pq int; px int; pa1 int; va int; vf int; vq int; rsa int; rsf int; escrita text; situ text;
begin
  select c.id into v_f from public.casas c where c.tipo = 'familia' limit 1;
  insert into auth.users (id, aud, role, email) values (a, 'authenticated', 'authenticated', 'pd-a@example.invalid'), (b, 'authenticated', 'authenticated', 'pd-b@example.invalid'),
    (f, 'authenticated', 'authenticated', 'pd-f@example.invalid'), (g, 'authenticated', 'authenticated', 'pd-g@example.invalid'),
    (q, 'authenticated', 'authenticated', 'pd-q@example.invalid'), (x, 'authenticated', 'authenticated', 'pd-x@example.invalid');
  insert into public.casa_membros (casa_id, user_id) values (v_f, a), (v_f, b);
  insert into public.casa_membros (casa_id, user_id, papel) values (v_f, f, 'filho'), (v_f, g, 'filho'), (v_f, q, 'quadro');
  insert into public.quadro_pedidos (casa_id, filho_id, titulo, dia) values (v_f, f, 'PD aniversário', current_date + 3) returning id into p;
  insert into public.quadro_pedidos_vistos (casa_id, pedido_id, user_id) values (v_f, p, a);
  insert into public.quadro_pedidos_respostas (casa_id, pedido_id, user_id, decisao) values (v_f, p, a, 'pode');
  begin
    insert into public.quadro_pedidos (casa_id, filho_id, titulo, dia, situacao) values (v_f, f, 'ruim', current_date, 'talvez');
    situ := 'PERMITIDO (ruim)';
  exception when check_violation then situ := 'negado';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into pa from public.quadro_pedidos where titulo like 'PD %';
  select count(*) into va from public.quadro_pedidos_vistos where pedido_id = p;
  select count(*) into rsa from public.quadro_pedidos_respostas where pedido_id = p;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into pa1 from public.quadro_pedidos where titulo like 'PD %';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into pb from public.quadro_pedidos where titulo like 'PD %';
  perform set_config('request.jwt.claims', json_build_object('sub', f, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into pf from public.quadro_pedidos where titulo like 'PD %';
  select count(*) into vf from public.quadro_pedidos_vistos where pedido_id = p;
  select count(*) into rsf from public.quadro_pedidos_respostas where pedido_id = p;
  begin
    insert into public.quadro_pedidos (casa_id, filho_id, titulo, dia) values (v_f, f, 'PD direto', current_date);
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into pg from public.quadro_pedidos where titulo like 'PD %';
  perform set_config('request.jwt.claims', json_build_object('sub', q, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into pq from public.quadro_pedidos where titulo like 'PD %';
  select count(*) into vq from public.quadro_pedidos_vistos where pedido_id = p;
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into px from public.quadro_pedidos where titulo like 'PD %';
  execute 'reset role';

  raise exception 'RESULTADO adulto=% outro_adulto=% filho_autor=% outro_filho=% tablet=% estranho=% adulto_aal1=% vistos_adulto=% vistos_filho=% vistos_tablet=% respostas_adulto=% respostas_filho=% escrita_pelo_navegador=% situacao_invalida=%',
    pa, pb, pf, pg, pq, px, pa1, va, vf, vq, rsa, rsf, escrita, situ;
end
$$;
