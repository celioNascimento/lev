-- Teste do banco para os pedidos de veículo do Muse: ações 'km', 'abastecimento', 'servico' e 'vencimento' e as colunas novas de muse_pedidos.
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261213230000_muse_pedidos_veiculo.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado (tudo "ok", "negado/negada" ou 0):
--   km_valido=ok abastecimento_valido=ok abastecimento_sem_valor=ok servico_valido=ok vencimento_fixo=ok vencimento_outro=ok pedidos_antigos_validos=ok
--   km_sem_veiculo=negado km_com_valor=negado km_negativo=negado abast_sem_tanque=negado abast_quantidade_zero=negada abast_valor_zero=negado
--   servico_sem_itens=negado servico_itens_vazio=negado servico_13_itens=negado venc_outro_sem_nome=negado venc_fixo_com_nome=negado venc_cnh=negado
--   venc_sem_tipo=negado gasto_com_veiculo=negado criar_com_km=negado acao_ruim=negada authenticated=0 anon=0 escrita_authenticated=negada
--   apagar_veiculo_leva_pedido=0 apagar_chave_leva_pedido=0

do $$
declare
  v_casa uuid; v_adulto uuid; v_chave uuid; v_veiculo uuid; v_veiculo2 uuid;
  r text := '';
  n_auth int; n_anon int; n_veic int; n_chave int; escrita text;
begin
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;

  insert into public.veiculos (casa_id, tipo, apelido) values (v_casa, 'carro', 'Carro de teste pedido') returning id into v_veiculo;
  insert into public.veiculos (casa_id, tipo, apelido) values (v_casa, 'moto', 'Moto de teste pedido') returning id into v_veiculo2;
  insert into public.chaves_muse (user_id, casa_id, nome, prefixo, hash, expira_em, escopo) values (v_adulto, v_casa, 'Chave de teste veiculo', 'lev_muse_vei123', repeat('5', 64), now() + interval '7 days', 'agenda') returning id into v_chave;

  -- ---------- pedidos válidos ----------
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, km, dia, expira_em) values (v_chave, v_adulto, v_casa, 'km', v_veiculo, 48200, current_date, now() + interval '24 hours');
    r := r || 'km_valido=ok ';
  exception when others then r := r || 'km_valido=FALHOU:' || sqlerrm || ' ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, dia, km, quantidade, tanque_cheio, valor, expira_em) values (v_chave, v_adulto, v_casa, 'abastecimento', v_veiculo, current_date - 1, 48500, 38.5, true, 230, now() + interval '24 hours');
    r := r || 'abastecimento_valido=ok ';
  exception when others then r := r || 'abastecimento_valido=FALHOU:' || sqlerrm || ' ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, dia, km, quantidade, tanque_cheio, expira_em) values (v_chave, v_adulto, v_casa, 'abastecimento', v_veiculo2, current_date, 12000, 9.2, false, now() + interval '24 hours');
    r := r || 'abastecimento_sem_valor=ok ';
  exception when others then r := r || 'abastecimento_sem_valor=FALHOU:' || sqlerrm || ' ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, dia, km, itens, valor, expira_em) values (v_chave, v_adulto, v_casa, 'servico', v_veiculo, current_date - 2, 48000, array['Óleo e filtro', 'Alinhamento'], 420, now() + interval '24 hours');
    r := r || 'servico_valido=ok ';
  exception when others then r := r || 'servico_valido=FALHOU:' || sqlerrm || ' ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, dia, tipo_vencimento, valor, expira_em) values (v_chave, v_adulto, v_casa, 'vencimento', v_veiculo, date '2028-01-10', 'ipva', 1200, now() + interval '24 hours');
    r := r || 'vencimento_fixo=ok ';
  exception when others then r := r || 'vencimento_fixo=FALHOU:' || sqlerrm || ' ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, titulo, dia, tipo_vencimento, expira_em) values (v_chave, v_adulto, v_casa, 'vencimento', v_veiculo, 'Vistoria', date '2028-03-01', 'outro', now() + interval '24 hours');
    r := r || 'vencimento_outro=ok ';
  exception when others then r := r || 'vencimento_outro=FALHOU:' || sqlerrm || ' ';
  end;

  -- Os pedidos que já existem (compromisso, conta, gasto) continuam válidos, com as colunas de veículo nulas.
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, expira_em) values (v_chave, v_adulto, v_casa, 'criar', 'Dentista', current_date + 3, now() + interval '24 hours');
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, compromisso_id, expira_em) values (v_chave, v_adulto, v_casa, 'excluir', gen_random_uuid(), now() + interval '24 hours');
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'conta', 'Dentista', current_date, 150, 'Saúde', now() + interval '24 hours');
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, expira_em) values (v_chave, v_adulto, v_casa, 'gasto', 'Padaria', current_date, 15, now() + interval '24 hours');
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'plano', 'Jantar', current_date + 5, 300, 'Lazer', now() + interval '24 hours');
    r := r || 'pedidos_antigos_validos=ok ';
  exception when others then r := r || 'pedidos_antigos_validos=FALHOU:' || sqlerrm || ' ';
  end;

  -- ---------- pedidos que o banco tem de recusar ----------
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, km, dia, expira_em) values (v_chave, v_adulto, v_casa, 'km', 100, current_date, now() + interval '1 hour');
    r := r || 'km_sem_veiculo=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'km_sem_veiculo=negado ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, km, dia, valor, expira_em) values (v_chave, v_adulto, v_casa, 'km', v_veiculo, 100, current_date, 10, now() + interval '1 hour');
    r := r || 'km_com_valor=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'km_com_valor=negado ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, km, dia, expira_em) values (v_chave, v_adulto, v_casa, 'km', v_veiculo, -1, current_date, now() + interval '1 hour');
    r := r || 'km_negativo=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'km_negativo=negado ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, dia, km, quantidade, expira_em) values (v_chave, v_adulto, v_casa, 'abastecimento', v_veiculo, current_date, 100, 10, now() + interval '1 hour');
    r := r || 'abast_sem_tanque=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'abast_sem_tanque=negado ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, dia, km, quantidade, tanque_cheio, expira_em) values (v_chave, v_adulto, v_casa, 'abastecimento', v_veiculo, current_date, 100, 0, true, now() + interval '1 hour');
    r := r || 'abast_quantidade_zero=PERMITIDA(ruim) ';
  exception when check_violation then r := r || 'abast_quantidade_zero=negada ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, dia, km, quantidade, tanque_cheio, valor, expira_em) values (v_chave, v_adulto, v_casa, 'abastecimento', v_veiculo, current_date, 100, 10, true, 0, now() + interval '1 hour');
    r := r || 'abast_valor_zero=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'abast_valor_zero=negado ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, dia, km, expira_em) values (v_chave, v_adulto, v_casa, 'servico', v_veiculo, current_date, 100, now() + interval '1 hour');
    r := r || 'servico_sem_itens=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'servico_sem_itens=negado ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, dia, km, itens, expira_em) values (v_chave, v_adulto, v_casa, 'servico', v_veiculo, current_date, 100, array[]::text[], now() + interval '1 hour');
    r := r || 'servico_itens_vazio=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'servico_itens_vazio=negado ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, dia, km, itens, expira_em) values (v_chave, v_adulto, v_casa, 'servico', v_veiculo, current_date, 100, array['a1','a2','a3','a4','a5','a6','a7','a8','a9','a10','a11','a12','a13'], now() + interval '1 hour');
    r := r || 'servico_13_itens=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'servico_13_itens=negado ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, dia, tipo_vencimento, expira_em) values (v_chave, v_adulto, v_casa, 'vencimento', v_veiculo, date '2028-03-01', 'outro', now() + interval '1 hour');
    r := r || 'venc_outro_sem_nome=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'venc_outro_sem_nome=negado ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, titulo, dia, tipo_vencimento, expira_em) values (v_chave, v_adulto, v_casa, 'vencimento', v_veiculo, 'IPVA', date '2028-01-10', 'ipva', now() + interval '1 hour');
    r := r || 'venc_fixo_com_nome=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'venc_fixo_com_nome=negado ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, dia, tipo_vencimento, expira_em) values (v_chave, v_adulto, v_casa, 'vencimento', v_veiculo, date '2028-01-10', 'cnh', now() + interval '1 hour');
    r := r || 'venc_cnh=PERMITIDA(ruim) ';
  exception when check_violation then r := r || 'venc_cnh=negada ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, dia, expira_em) values (v_chave, v_adulto, v_casa, 'vencimento', v_veiculo, date '2028-01-10', now() + interval '1 hour');
    r := r || 'venc_sem_tipo=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'venc_sem_tipo=negado ';
  end;
  -- Coluna de veículo em pedido que não é de veículo.
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, veiculo_id, expira_em) values (v_chave, v_adulto, v_casa, 'gasto', 'Gasto com veículo', current_date, 10, v_veiculo, now() + interval '1 hour');
    r := r || 'gasto_com_veiculo=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'gasto_com_veiculo=negado ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, km, expira_em) values (v_chave, v_adulto, v_casa, 'criar', 'Compromisso com km', current_date, 100, now() + interval '1 hour');
    r := r || 'criar_com_km=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'criar_com_km=negado ';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, km, dia, expira_em) values (v_chave, v_adulto, v_casa, 'combustivel', v_veiculo, 100, current_date, now() + interval '1 hour');
    r := r || 'acao_ruim=PERMITIDA(ruim) ';
  exception when check_violation then r := r || 'acao_ruim=negada ';
  end;

  -- Adulto da casa, com segundo fator, não enxerga nem grava: a tabela não tem política e o acesso está revogado.
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  begin
    select count(*) into n_auth from public.muse_pedidos;
  exception when insufficient_privilege then n_auth := 0;
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, veiculo_id, km, dia, expira_em) values (v_chave, v_adulto, v_casa, 'km', v_veiculo, 1, current_date, now() + interval '1 hour');
    escrita := 'PERMITIDA (ruim)';
  exception when insufficient_privilege then escrita := 'negada';
  end;
  reset role;

  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  begin
    select count(*) into n_anon from public.muse_pedidos;
  exception when insufficient_privilege then n_anon := 0;
  end;
  reset role;

  -- Apagar o veículo leva os pedidos dele; apagar a chave leva os que sobraram.
  delete from public.veiculos where id in (v_veiculo, v_veiculo2);
  select count(*) into n_veic from public.muse_pedidos where veiculo_id in (v_veiculo, v_veiculo2);
  delete from public.chaves_muse where id = v_chave;
  select count(*) into n_chave from public.muse_pedidos where chave_id = v_chave;

  raise exception 'RESULTADO % authenticated=% anon=% escrita_authenticated=% apagar_veiculo_leva_pedido=% apagar_chave_leva_pedido=% (erro proposital: desfaz tudo)', r, n_auth, n_anon, escrita, n_veic, n_chave;
end $$;
