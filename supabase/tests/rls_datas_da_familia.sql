-- Teste das datas da família. Rode em HOMOLOGAÇÃO, depois da migration 20261205030045.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   dia_sem_mes=negado dia_31_em_abril=negado ano_sem_data=negado fev29_em_2019=negado fev29_em_2020=ok ano_1899=negado
--   adulto_ve_datas=3 adulto_ve_ano=2 filho_ve_datas=3 filho_ve_ano(esperado 0)=0 tablet_ve_datas=3 tablet_ve_ano(esperado 0)=0
--   estranho_ve_datas(esperado 0)=0 aal1_adulto_ve_datas(esperado 0)=0 sem_data_fora(esperado 0)=0 casa_pessoal_ve(esperado 0)=0
--   adulto_le_casamento=1 filho_le_casamento(esperado 0)=0 tablet_le_casamento(esperado 0)=0 estranho_le_casamento(esperado 0)=0
--   casamento_duplicado=negado escrever_pelo_navegador=negado

do $$
declare
  v_casa uuid; v_pessoal uuid;
  v_g uuid := gen_random_uuid(); v_c uuid := gen_random_uuid(); v_f uuid := gen_random_uuid(); v_t uuid := gen_random_uuid(); v_x uuid := gen_random_uuid(); v_s uuid := gen_random_uuid();
  r_dia_sem_mes text; r_31_abril text; r_ano_sem_data text; r_fev_2019 text; r_fev_2020 text; r_1899 text;
  a_datas int; a_ano int; f_datas int; f_ano int; t_datas int; t_ano int; x_datas int; a1_datas int; sem_data int; p_ve int;
  a_cas int; f_cas int; t_cas int; x_cas int; dup text; nav text;
begin
  insert into auth.users (id, aud, role, email) values (v_g, 'authenticated', 'authenticated', 'teste-datas-g@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_c, 'authenticated', 'authenticated', 'teste-datas-c@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_f, 'authenticated', 'authenticated', 'teste-datas-f@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_t, 'authenticated', 'authenticated', 'tablet.datas@familia.lev.invalid');
  insert into auth.users (id, aud, role, email) values (v_x, 'authenticated', 'authenticated', 'teste-datas-x@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_s, 'authenticated', 'authenticated', 'teste-datas-s@example.invalid');
  insert into public.casas (nome, tipo) values ('Família teste datas', 'familia') returning id into v_casa;
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (v_casa, v_g, 'adulto', true);
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (v_casa, v_c, 'adulto', false);
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (v_casa, v_f, 'filho', false);
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (v_casa, v_t, 'quadro', false);
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (v_casa, v_s, 'adulto', false);

  insert into public.perfis_pessoa (user_id, nome) values (v_g, 'Célio') on conflict (user_id) do nothing;
  insert into public.perfis_pessoa (user_id, nome) values (v_c, 'Giselle') on conflict (user_id) do nothing;
  insert into public.perfis_pessoa (user_id, nome) values (v_f, 'Léo') on conflict (user_id) do nothing;
  insert into public.perfis_pessoa (user_id, nome) values (v_t, 'Sala') on conflict (user_id) do nothing;
  insert into public.perfis_pessoa (user_id, nome) values (v_s, 'Sem data') on conflict (user_id) do nothing;
  insert into public.perfis_pessoa (user_id, nome) values (v_x, 'Estranho') on conflict (user_id) do nothing;

  -- Restrições das colunas novas.
  begin update public.perfis_pessoa set nasc_dia = 10 where user_id = v_g; r_dia_sem_mes := 'PERMITIDO (ruim)'; exception when check_violation then r_dia_sem_mes := 'negado'; end;
  begin update public.perfis_pessoa set nasc_dia = 31, nasc_mes = 4 where user_id = v_g; r_31_abril := 'PERMITIDO (ruim)'; exception when check_violation then r_31_abril := 'negado'; end;
  begin update public.perfis_pessoa set nasc_ano = 1990 where user_id = v_g; r_ano_sem_data := 'PERMITIDO (ruim)'; exception when check_violation then r_ano_sem_data := 'negado'; end;
  begin update public.perfis_pessoa set nasc_dia = 29, nasc_mes = 2, nasc_ano = 2019 where user_id = v_g; r_fev_2019 := 'PERMITIDO (ruim)'; exception when check_violation then r_fev_2019 := 'negado'; end;
  begin update public.perfis_pessoa set nasc_dia = 29, nasc_mes = 2, nasc_ano = 2020 where user_id = v_g; r_fev_2020 := 'ok'; exception when check_violation then r_fev_2020 := 'NEGADO (ruim)'; end;
  begin update public.perfis_pessoa set nasc_dia = 1, nasc_mes = 1, nasc_ano = 1899 where user_id = v_g; r_1899 := 'PERMITIDO (ruim)'; exception when check_violation then r_1899 := 'negado'; end;

  -- Datas de verdade: Célio com ano, Giselle sem ano, Léo (filho) com ano. O "sem data" e o tablet ficam sem.
  update public.perfis_pessoa set nasc_dia = 20, nasc_mes = 6, nasc_ano = 1985 where user_id = v_g;
  update public.perfis_pessoa set nasc_dia = 10, nasc_mes = 12, nasc_ano = null where user_id = v_c;
  update public.perfis_pessoa set nasc_dia = 4, nasc_mes = 12, nasc_ano = 2018 where user_id = v_f;

  insert into public.casa_datas (casa_id, tipo, dia, mes, ano, atualizado_por) values (v_casa, 'casamento', 15, 5, 2012, v_g);
  begin
    insert into public.casa_datas (casa_id, tipo, dia, mes) values (v_casa, 'casamento', 16, 5);
    dup := 'PERMITIDO (ruim)';
  exception when unique_violation then dup := 'negado';
  end;

  -- A casa pessoal do Célio (se existir) nunca devolve datas da "família".
  select id into v_pessoal from public.casas where tipo = 'pessoal' and dono_id = v_g limit 1;

  execute 'set local role authenticated';

  perform set_config('request.jwt.claims', json_build_object('sub', v_g, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*), count(nasc_ano) into a_datas, a_ano from public.datas_da_familia(v_casa);
  select count(*) into sem_data from public.datas_da_familia(v_casa) where nome in ('Sem data', 'Sala');
  select count(*) into a_cas from public.casa_datas where casa_id = v_casa;
  if v_pessoal is not null then select count(*) into p_ve from public.datas_da_familia(v_pessoal); else p_ve := 0; end if;
  begin update public.casa_datas set dia = 1 where casa_id = v_casa; nav := 'PERMITIDO (ruim)'; exception when insufficient_privilege then nav := 'negado'; end;

  perform set_config('request.jwt.claims', json_build_object('sub', v_f, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*), count(nasc_ano) into f_datas, f_ano from public.datas_da_familia(v_casa);
  select count(*) into f_cas from public.casa_datas where casa_id = v_casa;

  -- O tablet não tem segundo fator (aal1) e mesmo assim lê os aniversários.
  perform set_config('request.jwt.claims', json_build_object('sub', v_t, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*), count(nasc_ano) into t_datas, t_ano from public.datas_da_familia(v_casa);
  select count(*) into t_cas from public.casa_datas where casa_id = v_casa;

  perform set_config('request.jwt.claims', json_build_object('sub', v_x, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into x_datas from public.datas_da_familia(v_casa);
  select count(*) into x_cas from public.casa_datas where casa_id = v_casa;

  -- Adulto sem segundo fator não lê nada.
  perform set_config('request.jwt.claims', json_build_object('sub', v_g, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into a1_datas from public.datas_da_familia(v_casa);
  execute 'reset role';

  raise exception 'RESULTADO dia_sem_mes=% dia_31_em_abril=% ano_sem_data=% fev29_em_2019=% fev29_em_2020=% ano_1899=% adulto_ve_datas=% adulto_ve_ano=% filho_ve_datas=% filho_ve_ano(esperado 0)=% tablet_ve_datas=% tablet_ve_ano(esperado 0)=% estranho_ve_datas(esperado 0)=% aal1_adulto_ve_datas(esperado 0)=% sem_data_fora(esperado 0)=% casa_pessoal_ve(esperado 0)=% adulto_le_casamento=% filho_le_casamento(esperado 0)=% tablet_le_casamento(esperado 0)=% estranho_le_casamento(esperado 0)=% casamento_duplicado=% escrever_pelo_navegador=%',
    r_dia_sem_mes, r_31_abril, r_ano_sem_data, r_fev_2019, r_fev_2020, r_1899, a_datas, a_ano, f_datas, f_ano, t_datas, t_ano, x_datas, a1_datas, sem_data, p_ve, a_cas, f_cas, t_cas, x_cas, dup, nav;
end $$;
