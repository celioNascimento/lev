-- Teste da agenda do Quadro. Rode em HOMOLOGAÇÃO (SQL Editor), depois das migrations 20261204190000 e 20261204210000.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   criador=3 outro_adulto=2 filho_convidado=2 outro_filho=1 tablet=1 estranho=0 criador_aal1=0 convite_do_criador=1 convite_do_filho=1 convite_do_outro_filho=0 escrita_pelo_navegador=negada hora_fim_sem_inicio=negado

do $$
declare
  v_f uuid; a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); f uuid := gen_random_uuid(); g uuid := gen_random_uuid(); q uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  c1 uuid; c2 uuid; c3 uuid;
  ra int; rb int; rf int; rg int; rq int; rx int; ra1 int; conv_f int; conv_g int; conv_a int; escrita text; hora text;
begin
  select c.id into v_f from public.casas c where c.tipo = 'familia' limit 1;
  insert into auth.users (id, aud, role, email) values (a, 'authenticated', 'authenticated', 'ag-a@example.invalid'), (b, 'authenticated', 'authenticated', 'ag-b@example.invalid'),
    (f, 'authenticated', 'authenticated', 'ag-f@example.invalid'), (g, 'authenticated', 'authenticated', 'ag-g@example.invalid'),
    (q, 'authenticated', 'authenticated', 'ag-q@example.invalid'), (x, 'authenticated', 'authenticated', 'ag-x@example.invalid');
  insert into public.casa_membros (casa_id, user_id) values (v_f, a), (v_f, b);
  insert into public.casa_membros (casa_id, user_id, papel) values (v_f, f, 'filho'), (v_f, g, 'filho'), (v_f, q, 'quadro');
  insert into public.quadro_compromissos (casa_id, titulo, dia, criado_por) values (v_f, 'AG todos', current_date, a) returning id into c1;
  insert into public.quadro_compromissos (casa_id, titulo, dia, so_adultos, criado_por) values (v_f, 'AG surpresa', current_date, true, a) returning id into c2;
  insert into public.quadro_compromissos (casa_id, titulo, dia, para_todos, criado_por) values (v_f, 'AG so Léo', current_date, false, a) returning id into c3;
  insert into public.quadro_convites (casa_id, compromisso_id, user_id) values (v_f, c3, f);
  begin
    insert into public.quadro_compromissos (casa_id, titulo, dia, hora_fim) values (v_f, 'ruim', current_date, '10:00');
    hora := 'PERMITIDO (ruim)';
  exception when check_violation then hora := 'negado';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into ra from public.quadro_compromissos where titulo like 'AG %';
  select count(*) into conv_a from public.quadro_convites where compromisso_id = c3;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into ra1 from public.quadro_compromissos where titulo like 'AG %';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into rb from public.quadro_compromissos where titulo like 'AG %';
  perform set_config('request.jwt.claims', json_build_object('sub', f, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into rf from public.quadro_compromissos where titulo like 'AG %';
  select count(*) into conv_f from public.quadro_convites where compromisso_id = c3;
  begin
    insert into public.quadro_compromissos (casa_id, titulo, dia) values (v_f, 'AG direto', current_date);
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into rg from public.quadro_compromissos where titulo like 'AG %';
  select count(*) into conv_g from public.quadro_convites where compromisso_id = c3;
  perform set_config('request.jwt.claims', json_build_object('sub', q, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into rq from public.quadro_compromissos where titulo like 'AG %';
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into rx from public.quadro_compromissos where titulo like 'AG %';
  execute 'reset role';

  raise exception 'RESULTADO criador(esperado 3)=% outro_adulto(esperado 2)=% filho_convidado(esperado 2)=% outro_filho(esperado 1)=% tablet(esperado 1)=% estranho(esperado 0)=% criador_aal1(esperado 0)=% convite_do_criador(1)=% convite_do_filho(1)=% convite_do_outro_filho(0)=% escrita_pelo_navegador=% hora_fim_sem_inicio=%',
    ra, rb, rf, rg, rq, rx, ra1, conv_a, conv_f, conv_g, escrita, hora;
end
$$;
