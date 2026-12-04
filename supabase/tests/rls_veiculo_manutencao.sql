-- Teste de acesso (RLS) e regras das tabelas veiculo_planos e veiculo_manutencoes.
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration veiculo_manutencao.
-- (Supõe que ainda não haja planos nem serviços reais; senão, os números esperados somam o que já existe.)
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   planos_adulto_aal2=1 planos_adulto_aal1=0 planos_estranho=0 planos_filho=0 planos_tablet=0
--   serv_adulto_aal2=2 serv_adulto_aal1=0 serv_estranho=0 serv_filho=0 serv_tablet=0
--   anon_erro(-2)=-2 escrita_adulto=negada: ...
--   plano_sem_intervalo=negado plano_nome_repetido=negado plano_km_zero=negado servico_km_negativo=negado servico_descricao_curta=negada
--   plano_no_mesmo_servico_duas_vezes=negado apagar_plano_mantem_servico=1 apagar_veiculo_leva_tudo=0

do $$
declare
  v_casa uuid; v_adulto uuid; v_filho uuid := gen_random_uuid(); v_tablet uuid := gen_random_uuid(); v_veiculo uuid; v_plano uuid; v_servico uuid := gen_random_uuid();
  p_adulto int; p_aal1 int; p_estranho int; p_filho int; p_tablet int;
  s_adulto int; s_aal1 int; s_estranho int; s_filho int; s_tablet int; n_anon int;
  escrita text; sem_int text; nome_rep text; km_zero text; km_neg text; desc_curta text; plano_rep text; manteve int; sobrou int;
begin
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;
  insert into auth.users (id, aud, role, email) values (v_filho, 'authenticated', 'authenticated', 'teste-manut-filho@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_tablet, 'authenticated', 'authenticated', 'teste-manut-tablet@example.invalid');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_casa, v_filho, 'filho');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_casa, v_tablet, 'quadro');

  insert into public.veiculos (casa_id, tipo, apelido) values (v_casa, 'carro', 'Carro de teste') returning id into v_veiculo;
  insert into public.veiculo_planos (casa_id, veiculo_id, nome, a_cada_km, a_cada_meses) values (v_casa, v_veiculo, 'Óleo e filtro', 10000, 12) returning id into v_plano;
  insert into public.veiculo_manutencoes (casa_id, veiculo_id, servico_id, plano_id, descricao, data, km) values (v_casa, v_veiculo, v_servico, v_plano, 'Óleo e filtro', '2026-11-01', 45000);
  insert into public.veiculo_manutencoes (casa_id, veiculo_id, servico_id, plano_id, descricao, data, km) values (v_casa, v_veiculo, v_servico, null, 'Alinhamento', '2026-11-01', 45000);

  begin
    insert into public.veiculo_planos (casa_id, veiculo_id, nome) values (v_casa, v_veiculo, 'Sem intervalo');
    sem_int := 'PERMITIDO (ruim)';
  exception when check_violation then sem_int := 'negado';
  end;
  begin
    insert into public.veiculo_planos (casa_id, veiculo_id, nome, a_cada_km) values (v_casa, v_veiculo, ' ÓLEO E FILTRO ', 5000);
    nome_rep := 'PERMITIDO (ruim)';
  exception when unique_violation then nome_rep := 'negado';
  end;
  begin
    insert into public.veiculo_planos (casa_id, veiculo_id, nome, a_cada_km) values (v_casa, v_veiculo, 'Km zero', 0);
    km_zero := 'PERMITIDO (ruim)';
  exception when check_violation then km_zero := 'negado';
  end;
  begin
    insert into public.veiculo_manutencoes (casa_id, veiculo_id, servico_id, descricao, data, km) values (v_casa, v_veiculo, gen_random_uuid(), 'Teste', '2026-11-02', -1);
    km_neg := 'PERMITIDO (ruim)';
  exception when check_violation then km_neg := 'negado';
  end;
  begin
    insert into public.veiculo_manutencoes (casa_id, veiculo_id, servico_id, descricao, data, km) values (v_casa, v_veiculo, gen_random_uuid(), 'x', '2026-11-02', 100);
    desc_curta := 'PERMITIDA (ruim)';
  exception when check_violation then desc_curta := 'negada';
  end;
  begin
    insert into public.veiculo_manutencoes (casa_id, veiculo_id, servico_id, plano_id, descricao, data, km) values (v_casa, v_veiculo, v_servico, v_plano, 'Óleo de novo', '2026-11-01', 45000);
    plano_rep := 'PERMITIDO (ruim)';
  exception when unique_violation then plano_rep := 'negado';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into p_adulto from public.veiculo_planos;
  select count(*) into s_adulto from public.veiculo_manutencoes;
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into p_aal1 from public.veiculo_planos;
  select count(*) into s_aal1 from public.veiculo_manutencoes;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into p_estranho from public.veiculo_planos;
  select count(*) into s_estranho from public.veiculo_manutencoes;
  perform set_config('request.jwt.claims', json_build_object('sub', v_filho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into p_filho from public.veiculo_planos;
  select count(*) into s_filho from public.veiculo_manutencoes;
  perform set_config('request.jwt.claims', json_build_object('sub', v_tablet, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into p_tablet from public.veiculo_planos;
  select count(*) into s_tablet from public.veiculo_manutencoes;
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.veiculo_planos (casa_id, veiculo_id, nome, a_cada_km) values (v_casa, v_veiculo, 'Escrita direta', 100);
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.veiculo_planos;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';

  -- Apagar o plano mantém o histórico do serviço (plano_id vira nulo).
  delete from public.veiculo_planos where id = v_plano;
  select count(*) into manteve from public.veiculo_manutencoes where veiculo_id = v_veiculo and descricao = 'Óleo e filtro' and plano_id is null;

  -- Apagar o veículo leva planos e serviços (cascata).
  delete from public.veiculos where id = v_veiculo;
  select (select count(*) from public.veiculo_planos where veiculo_id = v_veiculo) + (select count(*) from public.veiculo_manutencoes where veiculo_id = v_veiculo) into sobrou;

  raise exception 'RESULTADO planos_adulto_aal2=% planos_adulto_aal1=% planos_estranho=% planos_filho=% planos_tablet=% serv_adulto_aal2=% serv_adulto_aal1=% serv_estranho=% serv_filho=% serv_tablet=% anon_erro(-2)=% escrita_adulto=% plano_sem_intervalo=% plano_nome_repetido=% plano_km_zero=% servico_km_negativo=% servico_descricao_curta=% plano_no_mesmo_servico_duas_vezes=% apagar_plano_mantem_servico=% apagar_veiculo_leva_tudo=%', p_adulto, p_aal1, p_estranho, p_filho, p_tablet, s_adulto, s_aal1, s_estranho, s_filho, s_tablet, n_anon, escrita, sem_int, nome_rep, km_zero, km_neg, desc_curta, plano_rep, manteve, sobrou;
end
$$;
