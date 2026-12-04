-- Teste de acesso (RLS) e regras das tabelas veiculo_vencimentos e veiculo_vencimento_historico.
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration veiculo_vencimentos.
-- (Supõe que ainda não haja vencimentos reais; senão, os números esperados somam o que já existe.)
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   venc_adulto_aal2=2 venc_adulto_aal1=0 venc_estranho=0 venc_filho=0 venc_tablet=0
--   hist_adulto_aal2=1 hist_adulto_aal1=0 hist_estranho=0 hist_filho=0 hist_tablet=0
--   tipo_invalido=negado cnh_com_veiculo=negado fixo_sem_veiculo=negado outro_sem_nome=negado ipva_repetido=negado outro_repetido=negado
--   cnh_duas_na_mesma_casa=negado data_antiga=negada apagar_conta_solta_ligacao=nulo apagar_veiculo_leva_tudo=0

do $$
declare
  v_casa uuid; v_adulto uuid; v_filho uuid := gen_random_uuid(); v_tablet uuid := gen_random_uuid(); v_veiculo uuid; v_venc uuid; v_conta uuid;
  c_adulto int; c_aal1 int; c_estranho int; c_filho int; c_tablet int;
  h_adulto int; h_aal1 int; h_estranho int; h_filho int; h_tablet int; n_anon int;
  escrita text; tipo_inv text; cnh_veic text; fixo_sem text; outro_sem text; ipva_rep text; outro_rep text; cnh_dup text; data_ant text; solta uuid; sobrou int;
begin
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;
  insert into auth.users (id, aud, role, email) values (v_filho, 'authenticated', 'authenticated', 'teste-venc-filho@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_tablet, 'authenticated', 'authenticated', 'teste-venc-tablet@example.invalid');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_casa, v_filho, 'filho');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_casa, v_tablet, 'quadro');

  insert into public.veiculos (casa_id, tipo, apelido) values (v_casa, 'carro', 'Carro de teste') returning id into v_veiculo;
  insert into public.contas_a_pagar (casa_id, nome, grupo, recorrencia, data_avulsa, valor_estimado, inicio) values (v_casa, 'IPVA teste', 'Carro e transporte', 'avulsa', '2026-03-10', 100, '2026-03') returning id into v_conta;
  insert into public.veiculo_vencimentos (casa_id, veiculo_id, tipo, vence_em, conta_a_pagar_id) values (v_casa, v_veiculo, 'ipva', '2026-03-10', v_conta) returning id into v_venc;
  insert into public.veiculo_vencimentos (casa_id, veiculo_id, tipo, nome, vence_em) values (v_casa, v_veiculo, 'outro', 'Vistoria', '2026-09-01');
  insert into public.veiculo_vencimento_historico (casa_id, vencimento_id, venceu_em) values (v_casa, v_venc, '2025-03-10');

  begin
    insert into public.veiculo_vencimentos (casa_id, veiculo_id, tipo, vence_em) values (v_casa, v_veiculo, 'placa', '2026-03-10');
    tipo_inv := 'PERMITIDO (ruim)';
  exception when check_violation then tipo_inv := 'negado';
  end;
  begin
    insert into public.veiculo_vencimentos (casa_id, veiculo_id, tipo, vence_em) values (v_casa, v_veiculo, 'cnh', '2030-01-01');
    cnh_veic := 'PERMITIDO (ruim)';
  exception when check_violation then cnh_veic := 'negado';
  end;
  begin
    insert into public.veiculo_vencimentos (casa_id, veiculo_id, tipo, vence_em) values (v_casa, null, 'seguro', '2030-01-01');
    fixo_sem := 'PERMITIDO (ruim)';
  exception when check_violation then fixo_sem := 'negado';
  end;
  begin
    insert into public.veiculo_vencimentos (casa_id, veiculo_id, tipo, vence_em) values (v_casa, v_veiculo, 'outro', '2030-01-01');
    outro_sem := 'PERMITIDO (ruim)';
  exception when check_violation then outro_sem := 'negado';
  end;
  begin
    insert into public.veiculo_vencimentos (casa_id, veiculo_id, tipo, vence_em) values (v_casa, v_veiculo, 'ipva', '2030-01-01');
    ipva_rep := 'PERMITIDO (ruim)';
  exception when unique_violation then ipva_rep := 'negado';
  end;
  begin
    insert into public.veiculo_vencimentos (casa_id, veiculo_id, tipo, nome, vence_em) values (v_casa, v_veiculo, 'outro', ' VISTORIA ', '2030-01-01');
    outro_rep := 'PERMITIDO (ruim)';
  exception when unique_violation then outro_rep := 'negado';
  end;
  -- CNH: uma por casa (a casa pessoal de cada pessoa; aqui, só para testar a regra).
  insert into public.veiculo_vencimentos (casa_id, veiculo_id, tipo, vence_em) values (v_casa, null, 'cnh', '2030-01-01');
  begin
    insert into public.veiculo_vencimentos (casa_id, veiculo_id, tipo, vence_em) values (v_casa, null, 'cnh', '2031-01-01');
    cnh_dup := 'PERMITIDO (ruim)';
  exception when unique_violation then cnh_dup := 'negado';
  end;
  begin
    insert into public.veiculo_vencimentos (casa_id, veiculo_id, tipo, nome, vence_em) values (v_casa, v_veiculo, 'outro', 'Muito antigo', '1900-01-01');
    data_ant := 'PERMITIDA (ruim)';
  exception when check_violation then data_ant := 'negada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into c_adulto from public.veiculo_vencimentos where tipo <> 'cnh';
  select count(*) into h_adulto from public.veiculo_vencimento_historico;
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into c_aal1 from public.veiculo_vencimentos;
  select count(*) into h_aal1 from public.veiculo_vencimento_historico;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into c_estranho from public.veiculo_vencimentos;
  select count(*) into h_estranho from public.veiculo_vencimento_historico;
  perform set_config('request.jwt.claims', json_build_object('sub', v_filho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into c_filho from public.veiculo_vencimentos;
  select count(*) into h_filho from public.veiculo_vencimento_historico;
  perform set_config('request.jwt.claims', json_build_object('sub', v_tablet, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into c_tablet from public.veiculo_vencimentos;
  select count(*) into h_tablet from public.veiculo_vencimento_historico;
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.veiculo_vencimentos (casa_id, veiculo_id, tipo, vence_em) values (v_casa, v_veiculo, 'seguro', '2030-01-01');
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.veiculo_vencimentos;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';

  -- Apagar a conta a pagar só solta a ligação (o vencimento continua).
  delete from public.contas_a_pagar where id = v_conta;
  select conta_a_pagar_id into solta from public.veiculo_vencimentos where id = v_venc;

  -- Apagar o veículo leva os vencimentos dele e o histórico (a CNH de teste é da casa, sem veículo, e some junto no rollback).
  delete from public.veiculos where id = v_veiculo;
  select (select count(*) from public.veiculo_vencimentos where veiculo_id = v_veiculo) + (select count(*) from public.veiculo_vencimento_historico where vencimento_id = v_venc) into sobrou;

  raise exception 'RESULTADO venc_adulto_aal2=% venc_adulto_aal1=% venc_estranho=% venc_filho=% venc_tablet=% hist_adulto_aal2=% hist_adulto_aal1=% hist_estranho=% hist_filho=% hist_tablet=% anon_erro(-2)=% escrita_adulto=% tipo_invalido=% cnh_com_veiculo=% fixo_sem_veiculo=% outro_sem_nome=% ipva_repetido=% outro_repetido=% cnh_duas_na_mesma_casa=% data_antiga=% apagar_conta_solta_ligacao=% apagar_veiculo_leva_tudo=%', c_adulto, c_aal1, c_estranho, c_filho, c_tablet, h_adulto, h_aal1, h_estranho, h_filho, h_tablet, n_anon, escrita, tipo_inv, cnh_veic, fixo_sem, outro_sem, ipva_rep, outro_rep, cnh_dup, data_ant, coalesce(solta::text, 'nulo'), sobrou;
end
$$;
