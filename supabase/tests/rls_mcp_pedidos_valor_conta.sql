-- Teste de acesso (RLS) e regras do pedido de novo valor de conta. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration
-- 20261228180000_mcp_pedidos_valor_conta. Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo.
-- Esperado:
--   adulto_aal2=0 mes=ok conta=ok mes_sem_mes=negado conta_com_mes=negado com_dia=negado sem_anterior=negado
--   criar_com_conta=negado apagar_conta_apaga_pedidos=0

do $$
declare
  v_casa uuid; v_adulto uuid; v_conexao uuid; v_conta uuid;
  n_adulto int; mes text; conta text; mes_sem_mes text; conta_com_mes text; com_dia text; sem_anterior text; criar_com_conta text; n_apagados int;
begin
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;
  insert into public.conexoes_mcp (user_id, casa_id, client_id, nome_do_cliente, host_do_retorno, permissao)
    values (v_adulto, v_casa, gen_random_uuid(), 'Claude (teste)', 'claude.ai', 'leitura_e_escrita') returning id into v_conexao;
  insert into public.contas_a_pagar (casa_id, nome, grupo, recorrencia, dia, valor_estimado, inicio)
    values (v_casa, 'teste-rls', 'Moradia', 'mensal', 7, 280, '2026-12') returning id into v_conta;

  begin
    insert into public.muse_pedidos (user_id, casa_id, acao, titulo, valor, conta_id, competencia, alcance, valor_anterior, expira_em, origem, conexao_id)
      values (v_adulto, v_casa, 'valor_conta', 'teste-rls', 236.55, v_conta, '2027-01', 'mes', 280, now() + interval '1 day', 'claude', v_conexao);
    mes := 'ok';
  exception when others then mes := 'NEGADO (ruim): ' || sqlerrm;
  end;
  begin
    insert into public.muse_pedidos (user_id, casa_id, acao, titulo, valor, conta_id, alcance, valor_anterior, expira_em, origem, conexao_id)
      values (v_adulto, v_casa, 'valor_conta', 'teste-rls', 250, v_conta, 'conta', 280, now() + interval '1 day', 'claude', v_conexao);
    conta := 'ok';
  exception when others then conta := 'NEGADO (ruim): ' || sqlerrm;
  end;

  -- Adulto da casa, com segundo fator, não enxerga nada: a tabela não tem política.
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  begin
    select count(*) into n_adulto from public.muse_pedidos;
  exception when insufficient_privilege then n_adulto := 0;
  end;
  reset role;

  begin
    insert into public.muse_pedidos (user_id, casa_id, acao, titulo, valor, conta_id, alcance, valor_anterior, expira_em, origem, conexao_id)
      values (v_adulto, v_casa, 'valor_conta', 'teste-rls', 236.55, v_conta, 'mes', 280, now() + interval '1 day', 'claude', v_conexao);
    mes_sem_mes := 'PERMITIDO (ruim)';
  exception when check_violation then mes_sem_mes := 'negado';
  end;
  begin
    insert into public.muse_pedidos (user_id, casa_id, acao, titulo, valor, conta_id, competencia, alcance, valor_anterior, expira_em, origem, conexao_id)
      values (v_adulto, v_casa, 'valor_conta', 'teste-rls', 250, v_conta, '2027-01', 'conta', 280, now() + interval '1 day', 'claude', v_conexao);
    conta_com_mes := 'PERMITIDO (ruim)';
  exception when check_violation then conta_com_mes := 'negado';
  end;
  begin
    insert into public.muse_pedidos (user_id, casa_id, acao, titulo, dia, valor, conta_id, competencia, alcance, valor_anterior, expira_em, origem, conexao_id)
      values (v_adulto, v_casa, 'valor_conta', 'teste-rls', current_date + 10, 236.55, v_conta, '2027-01', 'mes', 280, now() + interval '1 day', 'claude', v_conexao);
    com_dia := 'PERMITIDO (ruim)';
  exception when check_violation then com_dia := 'negado';
  end;
  begin
    insert into public.muse_pedidos (user_id, casa_id, acao, titulo, valor, conta_id, competencia, alcance, expira_em, origem, conexao_id)
      values (v_adulto, v_casa, 'valor_conta', 'teste-rls', 236.55, v_conta, '2027-01', 'mes', now() + interval '1 day', 'claude', v_conexao);
    sem_anterior := 'PERMITIDO (ruim)';
  exception when check_violation then sem_anterior := 'negado';
  end;
  begin
    insert into public.muse_pedidos (user_id, casa_id, acao, titulo, dia, conta_id, expira_em, origem, conexao_id)
      values (v_adulto, v_casa, 'criar', 'Com conta', current_date + 1, v_conta, now() + interval '1 day', 'claude', v_conexao);
    criar_com_conta := 'PERMITIDO (ruim)';
  exception when check_violation then criar_com_conta := 'negado';
  end;

  delete from public.contas_a_pagar where id = v_conta;
  select count(*) into n_apagados from public.muse_pedidos where conta_id = v_conta;

  raise exception 'RESULTADO adulto_aal2=% mes=% conta=% mes_sem_mes=% conta_com_mes=% com_dia=% sem_anterior=% criar_com_conta=% apagar_conta_apaga_pedidos=%',
    n_adulto, mes, conta, mes_sem_mes, conta_com_mes, com_dia, sem_anterior, criar_com_conta, n_apagados;
end $$;
