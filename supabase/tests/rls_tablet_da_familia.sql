-- Teste do tablet da família. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261204290000 (e das anteriores do Quadro).
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   papel=quadro pode_gerir=f perfil=Sala registro_pareou=1 tablet_aal1_ve_quadro=1 tablet_aal1_casas=1
--   adulto_aal1_ve_quadro(esperado 0)=0 filho_aal1_ve_quadro(esperado 0)=0 tablet_ve_codigos(esperado 0)=0
--   quarto_tablet=negado codigo_sem_reserva=negado desligar_adulto=negado
--   depois_de_desligar_ve(esperado 0)=0 registro_desligou=1

do $$
declare
  v_casa uuid; v_g uuid := gen_random_uuid(); v_filho uuid := gen_random_uuid();
  v_t1 uuid := gen_random_uuid(); v_t2 uuid := gen_random_uuid(); v_t3 uuid := gen_random_uuid(); v_t4 uuid := gen_random_uuid();
  v_c1 uuid; v_c2 uuid; v_c3 uuid; v_c4 uuid; v_c5 uuid;
  papel text; gerir boolean; perfil text; reg_pareou int;
  t_ve int; t_casas int; a1_ve int; f1_ve int; t_codigos int;
  quarto text; sem_reserva text; desligar_adulto text; depois int; reg_desligou int;
begin
  insert into auth.users (id, aud, role, email) values (v_g, 'authenticated', 'authenticated', 'teste-tablet-g@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_filho, 'authenticated', 'authenticated', 'teste-tablet-filho@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_t1, 'authenticated', 'authenticated', 'tablet.t1@familia.lev.invalid');
  insert into auth.users (id, aud, role, email) values (v_t2, 'authenticated', 'authenticated', 'tablet.t2@familia.lev.invalid');
  insert into auth.users (id, aud, role, email) values (v_t3, 'authenticated', 'authenticated', 'tablet.t3@familia.lev.invalid');
  insert into auth.users (id, aud, role, email) values (v_t4, 'authenticated', 'authenticated', 'tablet.t4@familia.lev.invalid');
  insert into public.casas (nome, tipo) values ('Família teste tablet', 'familia') returning id into v_casa;
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (v_casa, v_g, 'adulto', true);
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (v_casa, v_filho, 'filho', false);
  insert into public.quadro_compras (casa_id, nome) values (v_casa, 'Leite teste');

  -- Códigos já "reservados" pelo servidor (usado_em preenchido), como acontece antes de criar o login.
  insert into public.casa_tablet_codigos (casa_id, criado_por, codigo_hash, nome, expira_em, usado_em) values (v_casa, v_g, md5('1a') || md5('1b'), 'Sala', now() + interval '10 minutes', now()) returning id into v_c1;
  insert into public.casa_tablet_codigos (casa_id, criado_por, codigo_hash, nome, expira_em, usado_em) values (v_casa, v_g, md5('2a') || md5('2b'), 'Cozinha', now() + interval '10 minutes', now()) returning id into v_c2;
  insert into public.casa_tablet_codigos (casa_id, criado_por, codigo_hash, nome, expira_em, usado_em) values (v_casa, v_g, md5('3a') || md5('3b'), 'Quarto', now() + interval '10 minutes', now()) returning id into v_c3;
  insert into public.casa_tablet_codigos (casa_id, criado_por, codigo_hash, nome, expira_em, usado_em) values (v_casa, v_g, md5('4a') || md5('4b'), 'Extra', now() + interval '10 minutes', now()) returning id into v_c4;
  -- Este nunca foi reservado: concluir tem de recusar.
  insert into public.casa_tablet_codigos (casa_id, criado_por, codigo_hash, nome, expira_em) values (v_casa, v_g, md5('5a') || md5('5b'), 'Solto', now() + interval '10 minutes') returning id into v_c5;

  perform public.tablet_concluir(v_c1, v_t1);
  select m.papel, m.pode_gerir into papel, gerir from public.casa_membros m where m.casa_id = v_casa and m.user_id = v_t1;
  select nome into perfil from public.perfis_pessoa where user_id = v_t1;
  select count(*) into reg_pareou from public.casa_registro where casa_id = v_casa and acao = 'pareou_tablet' and alvo_id = v_t1 and ator_id = v_g;

  perform public.tablet_concluir(v_c2, v_t2);
  perform public.tablet_concluir(v_c3, v_t3);
  begin
    perform public.tablet_concluir(v_c4, v_t4);
    quarto := 'PERMITIDO (ruim)';
  exception when check_violation then quarto := 'negado';
  end;
  begin
    perform public.tablet_concluir(v_c5, v_t4);
    sem_reserva := 'PERMITIDO (ruim)';
  exception when sqlstate 'P0002' then sem_reserva := 'negado';
  end;

  execute 'set local role authenticated';
  -- O tablet NÃO tem segundo fator (aal1) e mesmo assim lê o Quadro.
  perform set_config('request.jwt.claims', json_build_object('sub', v_t1, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into t_ve from public.quadro_compras where casa_id = v_casa and nome = 'Leite teste';
  select count(*) into t_casas from public.casas_do_quadro();
  select count(*) into t_codigos from public.casa_tablet_codigos where casa_id = v_casa;
  -- A exceção é só do papel 'quadro': adulto e filho sem segundo fator continuam sem ler nada.
  perform set_config('request.jwt.claims', json_build_object('sub', v_g, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into a1_ve from public.quadro_compras where casa_id = v_casa;
  perform set_config('request.jwt.claims', json_build_object('sub', v_filho, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into f1_ve from public.quadro_compras where casa_id = v_casa;
  execute 'reset role';

  begin
    perform public.gerir_desligar_tablet(v_casa, v_g, v_filho);
    desligar_adulto := 'PERMITIDO (ruim)';
  exception when check_violation then desligar_adulto := 'negado';
  end;

  perform public.gerir_desligar_tablet(v_casa, v_g, v_t1);
  select count(*) into reg_desligou from public.casa_registro where casa_id = v_casa and acao = 'desligou_tablet' and alvo_id = v_t1 and alvo_nome = 'Sala';
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_t1, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into depois from public.quadro_compras where casa_id = v_casa;
  execute 'reset role';

  raise exception 'RESULTADO papel=% pode_gerir=% perfil=% registro_pareou=% tablet_aal1_ve_quadro=% tablet_aal1_casas=% adulto_aal1_ve_quadro(esperado 0)=% filho_aal1_ve_quadro(esperado 0)=% tablet_ve_codigos(esperado 0)=% quarto_tablet=% codigo_sem_reserva=% desligar_adulto=% depois_de_desligar_ve(esperado 0)=% registro_desligou=%',
    papel, gerir, perfil, reg_pareou, t_ve, t_casas, a1_ve, f1_ve, t_codigos, quarto, sem_reserva, desligar_adulto, depois, reg_desligou;
end $$;
