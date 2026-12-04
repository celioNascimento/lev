-- Teste do convite de adulto. Rode em HOMOLOGAÇÃO, depois da migration 20261204270000.
-- Usa uma família de teste e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   gestor_ve=1 adulto_comum_ve(0)=0 filho_ve(0)=0 gestor_aal1_ve(0)=0 hash_curto=negado
--   concluir_sem_reservar=negado concluir=ok entrou_sem_gerir=ok perfil=Nova registro_aceitou=1 concluir_de_novo=negado

do $$
declare
  v_casa uuid; v_g uuid := gen_random_uuid(); v_a uuid := gen_random_uuid(); v_f uuid := gen_random_uuid(); v_n uuid := gen_random_uuid();
  v_c1 uuid; v_c2 uuid;
  ver_g int; ver_a int; ver_f int; ver_g1 int; curto text; sem_reserva text; conc text; sem_gerir text; perfil text; reg int; de_novo text;
begin
  insert into auth.users (id, aud, role, email) values (v_g, 'authenticated', 'authenticated', 'teste-conv-g@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_a, 'authenticated', 'authenticated', 'teste-conv-a@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_f, 'authenticated', 'authenticated', 'teste-conv-f@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_n, 'authenticated', 'authenticated', 'teste-conv-n@example.invalid');
  insert into public.casas (nome, tipo) values ('Família teste convite', 'familia') returning id into v_casa;
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (v_casa, v_g, 'adulto', true);
  insert into public.casa_membros (casa_id, user_id, papel) values (v_casa, v_a, 'adulto');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_casa, v_f, 'filho');
  insert into public.casa_convites (casa_id, criado_por, codigo_hash, nome, expira_em) values (v_casa, v_g, repeat('a', 64), 'Nova', now() + interval '48 hours') returning id into v_c1;
  insert into public.casa_convites (casa_id, criado_por, codigo_hash, nome, expira_em) values (v_casa, v_g, repeat('b', 64), 'Outra', now() + interval '48 hours') returning id into v_c2;

  begin
    insert into public.casa_convites (casa_id, codigo_hash, nome, expira_em) values (v_casa, 'curto', 'X', now());
    curto := 'PERMITIDO (ruim)';
  exception when check_violation then curto := 'negado';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_g, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into ver_g from public.casa_convites where casa_id = v_casa and nome = 'Nova';
  perform set_config('request.jwt.claims', json_build_object('sub', v_g, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into ver_g1 from public.casa_convites where casa_id = v_casa;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into ver_a from public.casa_convites where casa_id = v_casa;
  perform set_config('request.jwt.claims', json_build_object('sub', v_f, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into ver_f from public.casa_convites where casa_id = v_casa;
  execute 'reset role';

  begin
    perform public.convite_concluir(v_c1, v_n, 'Nova');
    sem_reserva := 'PERMITIDO (ruim)';
  exception when sqlstate 'P0002' then sem_reserva := 'negado';
  end;
  update public.casa_convites set usado_em = now() where id = v_c1;
  perform public.convite_concluir(v_c1, v_n, 'Nova');
  conc := 'ok';
  sem_gerir := case when exists (select 1 from public.casa_membros where casa_id = v_casa and user_id = v_n and papel = 'adulto' and not pode_gerir) then 'ok' else 'FALHOU' end;
  select nome into perfil from public.perfis_pessoa where user_id = v_n;
  select count(*) into reg from public.casa_registro where casa_id = v_casa and acao = 'aceitou_convite';
  begin
    perform public.convite_concluir(v_c1, v_n, 'Nova');
    de_novo := 'PERMITIDO (ruim)';
  exception when sqlstate 'P0002' then de_novo := 'negado';
  end;

  raise exception 'RESULTADO gestor_ve=% adulto_comum_ve(0)=% filho_ve(0)=% gestor_aal1_ve(0)=% hash_curto=% concluir_sem_reservar=% concluir=% entrou_sem_gerir=% perfil=% registro_aceitou=% concluir_de_novo=%',
    ver_g, ver_a, ver_f, ver_g1, curto, sem_reserva, conc, sem_gerir, perfil, reg, de_novo;
end $$;
