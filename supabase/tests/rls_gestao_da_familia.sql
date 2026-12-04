-- Teste da gestão da família. Rode em HOMOLOGAÇÃO, depois da migration 20261204260000.
-- Usa uma família de teste só dele e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   gestor_ve_registro=2 adulto_comum_ve(0)=0 filho_ve(0)=0 gestor_aal1_ve(0)=0 filho_gestor=negado
--   dar_permissao=ok tirar_permissao=ok tirar_do_unico=negado remover_unico_gestor=negado
--   mudar_papel_de_adulto=negado mudar_papel_de_filho=ok pessoal_criada=1 remover_adulto=ok remover_quem_nao_e_membro=negado
--   registro_total=6

do $$
declare
  v_casa uuid; v_g uuid := gen_random_uuid(); v_a uuid := gen_random_uuid(); v_f uuid := gen_random_uuid();
  ver_g int; ver_a int; ver_f int; ver_g1 int; fg text; dar text; tirar text; unico text; rem_unico text;
  mp_adulto text; mp_filho text; pessoal int; rem text; rem_fora text; total int;
begin
  insert into auth.users (id, aud, role, email) values (v_g, 'authenticated', 'authenticated', 'teste-gest-g@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_a, 'authenticated', 'authenticated', 'teste-gest-a@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_f, 'authenticated', 'authenticated', 'teste-gest-f@example.invalid');
  insert into public.casas (nome, tipo) values ('Família teste gestão', 'familia') returning id into v_casa;
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (v_casa, v_g, 'adulto', true);
  insert into public.casa_membros (casa_id, user_id, papel) values (v_casa, v_a, 'adulto');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_casa, v_f, 'filho');
  insert into public.casa_registro (casa_id, ator_id, acao) values (v_casa, v_g, 'criou_convite');
  insert into public.casa_registro (casa_id, ator_id, acao) values (v_casa, v_g, 'aceitou_convite');

  begin
    update public.casa_membros set pode_gerir = true where casa_id = v_casa and user_id = v_f;
    fg := 'PERMITIDO (ruim)';
  exception when check_violation then fg := 'negado';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_g, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into ver_g from public.casa_registro where casa_id = v_casa;
  perform set_config('request.jwt.claims', json_build_object('sub', v_g, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into ver_g1 from public.casa_registro where casa_id = v_casa;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into ver_a from public.casa_registro where casa_id = v_casa;
  perform set_config('request.jwt.claims', json_build_object('sub', v_f, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into ver_f from public.casa_registro where casa_id = v_casa;
  execute 'reset role';

  perform public.gerir_definir_gestor(v_casa, v_g, v_a, 'A', true);
  dar := case when (select pode_gerir from public.casa_membros where casa_id = v_casa and user_id = v_a) then 'ok' else 'FALHOU' end;
  perform public.gerir_definir_gestor(v_casa, v_g, v_a, 'A', false);
  tirar := case when not (select pode_gerir from public.casa_membros where casa_id = v_casa and user_id = v_a) then 'ok' else 'FALHOU' end;
  begin
    perform public.gerir_definir_gestor(v_casa, v_g, v_g, 'G', false);
    unico := 'PERMITIDO (ruim)';
  exception when check_violation then unico := 'negado';
  end;
  begin
    perform public.gerir_remover_membro(v_casa, v_g, v_g, 'G');
    rem_unico := 'PERMITIDO (ruim)';
  exception when check_violation then rem_unico := 'negado';
  end;
  begin
    perform public.gerir_mudar_papel(v_casa, v_g, v_a, 'A');
    mp_adulto := 'PERMITIDO (ruim)';
  exception when check_violation then mp_adulto := 'negado';
  end;
  perform public.gerir_mudar_papel(v_casa, v_g, v_f, 'F');
  mp_filho := case when (select papel from public.casa_membros where casa_id = v_casa and user_id = v_f) = 'adulto' then 'ok' else 'FALHOU' end;
  select count(*) into pessoal from public.casas where tipo = 'pessoal' and dono_id = v_f;
  perform public.gerir_remover_membro(v_casa, v_g, v_a, 'A');
  rem := case when not exists (select 1 from public.casa_membros where casa_id = v_casa and user_id = v_a) then 'ok' else 'FALHOU' end;
  begin
    perform public.gerir_remover_membro(v_casa, v_g, v_a, 'A');
    rem_fora := 'PERMITIDO (ruim)';
  exception when sqlstate 'P0002' then rem_fora := 'negado';
  end;
  select count(*) into total from public.casa_registro where casa_id = v_casa;

  raise exception 'RESULTADO gestor_ve_registro=% adulto_comum_ve(0)=% filho_ve(0)=% gestor_aal1_ve(0)=% filho_gestor=% dar_permissao=% tirar_permissao=% tirar_do_unico=% remover_unico_gestor=% mudar_papel_de_adulto=% mudar_papel_de_filho=% pessoal_criada=% remover_adulto=% remover_quem_nao_e_membro=% registro_total=%',
    ver_g, ver_a, ver_f, ver_g1, fg, dar, tirar, unico, rem_unico, mp_adulto, mp_filho, pessoal, rem, rem_fora, total;
end $$;
