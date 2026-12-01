-- Teste de acesso (RLS) e regras do tipo de casa (família/pessoal). Rode em HOMOLOGAÇÃO (SQL Editor),
-- depois da migration 20261201210000. Insere dados falsos e termina com um erro DE PROPÓSITO,
-- que desfaz tudo (nada fica no banco). Esperado:
--   antigas_fora_da_familia=0 pessoal_sem_dono=negada familia_com_dono=negada tipo_invalido=negada
--   duas_pessoais=negada membro_alheio=negada dono_ve_as_suas(esperado 2)=2 dono_ve_a_do_outro(esperado 0)=0
--   outro_ve_so_a_sua(esperado 1)=1 outro_ve_familia(esperado 0)=0 aal1=0 estranho=0
--   escrita_membro=negada: ... anon_erro(-2)=-2 apagar_usuario_leva_casa_pessoal=0
-- (Precisa de pelo menos uma casa de família com um membro, como a de hoje.)

do $$
declare
  v_familia uuid; v_user uuid; v_outro uuid := gen_random_uuid();
  v_pessoal uuid; v_pessoal_outro uuid;
  n_antigas int; sem_dono text; familia_dono text; tipo_inv text; duas text; alheio text;
  n_dono int; n_dono_outra int; n_outro int; n_outro_familia int; n_aal1 int; n_estranho int;
  escrita text; n_anon int; n_apagada int;
begin
  select m.casa_id, m.user_id into v_familia, v_user
    from public.casa_membros m join public.casas c on c.id = m.casa_id
   where c.tipo = 'familia' limit 1;

  -- Toda casa sem dono (as de hoje) tem de ser 'familia'.
  select count(*) into n_antigas from public.casas where dono_id is null and tipo <> 'familia';

  -- Segunda pessoa de mentira (some no desfazer final).
  insert into auth.users (id, aud, role, email) values (v_outro, 'authenticated', 'authenticated', 'teste-rls-casas@example.invalid');

  begin
    insert into public.casas (nome, tipo) values ('Sem dono', 'pessoal');
    sem_dono := 'PERMITIDA (ruim)';
  exception when check_violation then sem_dono := 'negada';
  end;
  begin
    insert into public.casas (nome, tipo, dono_id) values ('Família com dono', 'familia', v_user);
    familia_dono := 'PERMITIDA (ruim)';
  exception when check_violation then familia_dono := 'negada';
  end;
  begin
    insert into public.casas (nome, tipo) values ('Tipo ruim', 'outra');
    tipo_inv := 'PERMITIDA (ruim)';
  exception when check_violation then tipo_inv := 'negada';
  end;

  insert into public.casas (nome, tipo, dono_id) values ('Pessoal teste', 'pessoal', v_user) returning id into v_pessoal;
  insert into public.casa_membros (casa_id, user_id) values (v_pessoal, v_user);
  insert into public.casas (nome, tipo, dono_id) values ('Pessoal do outro', 'pessoal', v_outro) returning id into v_pessoal_outro;
  insert into public.casa_membros (casa_id, user_id) values (v_pessoal_outro, v_outro);

  begin
    insert into public.casas (nome, tipo, dono_id) values ('Segunda pessoal', 'pessoal', v_user);
    duas := 'PERMITIDA (ruim)';
  exception when unique_violation then duas := 'negada';
  end;
  begin
    insert into public.casa_membros (casa_id, user_id) values (v_pessoal, v_outro);
    alheio := 'PERMITIDA (ruim)';
  exception when check_violation then alheio := 'negada';
  end;

  execute 'set local role authenticated';
  -- v_user: vê a família e a sua pessoal (2), nunca a pessoal do outro.
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_dono from public.casas where id in (v_familia, v_pessoal);
  select count(*) into n_dono_outra from public.casas where id = v_pessoal_outro;
  -- v_outro: só a sua pessoal; a família não é dele.
  perform set_config('request.jwt.claims', json_build_object('sub', v_outro, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_outro from public.casas where id in (v_pessoal, v_pessoal_outro);
  select count(*) into n_outro_familia from public.casas where id = v_familia;
  -- Sem segundo fator (aal1): nada.
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.casas where id in (v_familia, v_pessoal, v_pessoal_outro);
  -- Estranho (sem membro em casa nenhuma): nada.
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.casas where id in (v_familia, v_pessoal, v_pessoal_outro);
  -- Pelo navegador ninguém cria casa.
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.casas (nome, tipo, dono_id) values ('Pelo navegador', 'pessoal', gen_random_uuid());
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.casas;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';

  -- Apagar a pessoa leva a casa pessoal dela junto (e só ela).
  delete from auth.users where id = v_outro;
  select count(*) into n_apagada from public.casas where id = v_pessoal_outro;

  raise exception 'RESULTADO antigas_fora_da_familia=% pessoal_sem_dono=% familia_com_dono=% tipo_invalido=% duas_pessoais=% membro_alheio=% dono_ve_as_suas(esperado 2)=% dono_ve_a_do_outro(esperado 0)=% outro_ve_so_a_sua(esperado 1)=% outro_ve_familia(esperado 0)=% aal1=% estranho=% escrita_membro=% anon_erro(-2)=% apagar_usuario_leva_casa_pessoal=%',
    n_antigas, sem_dono, familia_dono, tipo_inv, duas, alheio, n_dono, n_dono_outra, n_outro, n_outro_familia, n_aal1, n_estranho, escrita, n_anon, n_apagada;
end
$$;
