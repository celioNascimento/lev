-- Teste da função retencao_executar (LGPD, PR 6).
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration 20261208100000_lgpd_retencao.
-- Cria dados de mentira (velhos e novos), roda a função primeiro SÓ CONTANDO e depois APAGANDO, e confere. Termina com um erro DE
-- PROPÓSITO, que desfaz tudo (nada fica gravado). Esperado: a linha RESULTADO com todas as conferências "ok":
--   contagem_nao_apaga | contagem_igual_ao_apagar | convites | codigos_tablet | cofre_lixeira | tarefas | pedidos_quadro
--   texto_do_pedido_limpo | pedido_de_conta_viva_intacto | pedido_recente_intacto | provas_antigas_saem | provas_recentes_ficam
--   registro_das_execucoes | prazo_zero_recusado | prazo_ausente_recusado | so_servico_executa

do $$
declare
  a uuid := gen_random_uuid(); f uuid; r1 jsonb; r2 jsonb; res text := ''; n int; t text; resp text;
  prazos jsonb := '{"convitesDias":90,"codigosTabletDias":90,"cofreLixeiraDias":30,"tarefasConferidasDias":90,"pedidosDecididosDias":365,"textoPedidosDias":90,"provasDias":1826}';
  c_velho uuid; c_recente uuid; c_usado uuid; c_ativo uuid; c_revog uuid;
  t_velho uuid; t_ativo uuid; i_velho uuid; i_recente uuid; i_viva uuid;
  k_velha uuid; k_recente uuid; p_velho uuid; p_recente uuid;
  s1 uuid; s2 uuid; s3 uuid; s4 uuid; e_velha uuid; e_recente uuid; co_velho uuid; co_recente uuid;
begin
  insert into auth.users (id, email) values (a, a || '@t.t');
  insert into public.casas (nome, tipo) values ('F', 'familia') returning id into f;
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (f, a, 'adulto', true);

  -- Convites: velho vencido (sai), vencido há pouco (fica), usado há 100 dias (sai), ativo (fica), revogado há 100 dias (sai).
  insert into public.casa_convites (casa_id, codigo_hash, nome, expira_em) values (f, repeat('a', 64), 'v', now() - interval '100 days') returning id into c_velho;
  insert into public.casa_convites (casa_id, codigo_hash, nome, expira_em) values (f, repeat('b', 64), 'r', now() - interval '10 days') returning id into c_recente;
  insert into public.casa_convites (casa_id, codigo_hash, nome, expira_em, usado_em) values (f, repeat('c', 64), 'u', now() + interval '5 days', now() - interval '100 days') returning id into c_usado;
  insert into public.casa_convites (casa_id, codigo_hash, nome, expira_em) values (f, repeat('d', 64), 'a', now() + interval '5 days') returning id into c_ativo;
  insert into public.casa_convites (casa_id, codigo_hash, nome, expira_em, revogado_em) values (f, repeat('e', 64), 'x', now() + interval '5 days', now() - interval '100 days') returning id into c_revog;
  -- Códigos de tablet: velho (sai), ativo (fica).
  insert into public.casa_tablet_codigos (casa_id, codigo_hash, nome, expira_em) values (f, repeat('f', 64), 'v', now() - interval '100 days') returning id into t_velho;
  insert into public.casa_tablet_codigos (casa_id, codigo_hash, nome, expira_em) values (f, repeat('1', 64), 'a', now() + interval '5 days') returning id into t_ativo;
  -- Cofre: na lixeira há 40 dias (sai), há 10 dias (fica), fora da lixeira (fica).
  insert into public.cofre_itens (id, casa_id, criado_por, formato, iv, blob, versao, apagado_em) values (gen_random_uuid(), f, a, 1, repeat('x', 12), 'x', 1, now() - interval '40 days') returning id into i_velho;
  insert into public.cofre_itens (id, casa_id, criado_por, formato, iv, blob, versao, apagado_em) values (gen_random_uuid(), f, a, 1, repeat('x', 12), 'x', 1, now() - interval '10 days') returning id into i_recente;
  insert into public.cofre_itens (id, casa_id, criado_por, formato, iv, blob, versao) values (gen_random_uuid(), f, a, 1, repeat('x', 12), 'x', 1) returning id into i_viva;
  -- Quadro: tarefa conferida há 100 dias (sai) e há 10 (fica); pedido decidido há 400 dias (sai) e há 10 (fica).
  insert into public.quadro_tarefas (casa_id, responsavel_id, titulo, prazo, feita_em, conferida_em) values (f, a, 'velha', current_date, now() - interval '101 days', now() - interval '100 days') returning id into k_velha;
  insert into public.quadro_tarefas (casa_id, responsavel_id, titulo, prazo, feita_em, conferida_em) values (f, a, 'recente', current_date, now() - interval '11 days', now() - interval '10 days') returning id into k_recente;
  insert into public.quadro_pedidos (casa_id, filho_id, titulo, dia, situacao, decidida_em) values (f, a, 'velho', current_date, 'aprovado', now() - interval '400 days') returning id into p_velho;
  insert into public.quadro_pedidos (casa_id, filho_id, titulo, dia, situacao, decidida_em) values (f, a, 'recente', current_date, 'negado', now() - interval '10 days') returning id into p_recente;
  -- Pedidos do titular: s1 conta excluída, respondido há 100 dias (texto sai, linha fica); s2 conta excluída, respondido há 6 anos (linha sai);
  -- s3 conta VIVA, respondido há 100 dias (intacto); s4 conta excluída, respondido há 10 dias (intacto).
  insert into public.solicitacoes_titular (user_id, tipo, descricao, estado, criada_em, prazo_em, respondida_em, resposta)
    values (null, 'outro', 'texto s1', 'atendida', now() - interval '110 days', now() - interval '95 days', now() - interval '100 days', 'resposta s1') returning id into s1;
  insert into public.solicitacoes_titular (user_id, tipo, descricao, estado, criada_em, prazo_em, respondida_em, resposta)
    values (null, 'outro', 'texto s2', 'atendida', now() - interval '2200 days', now() - interval '2185 days', now() - interval '2190 days', 'resposta s2') returning id into s2;
  insert into public.solicitacoes_titular (user_id, tipo, descricao, estado, criada_em, prazo_em, respondida_em, resposta)
    values (a, 'outro', 'texto s3', 'atendida', now() - interval '110 days', now() - interval '95 days', now() - interval '100 days', 'resposta s3') returning id into s3;
  insert into public.solicitacoes_titular (user_id, tipo, descricao, estado, criada_em, prazo_em, respondida_em, resposta)
    values (null, 'outro', 'texto s4', 'atendida', now() - interval '12 days', now() + interval '3 days', now() - interval '10 days', 'resposta s4') returning id into s4;
  -- Provas: exclusão concluída há 6 anos (sai) e há 10 dias (fica); consentimento sem titular de 6 anos (sai) e de 1 dia (fica).
  insert into public.exclusoes_conta (user_id, executar_em, concluida_em) values (null, now() - interval '2200 days', now() - interval '2190 days') returning id into e_velha;
  insert into public.exclusoes_conta (user_id, executar_em, concluida_em) values (null, now() - interval '12 days', now() - interval '10 days') returning id into e_recente;
  insert into public.consentimentos (user_id, tipo, versao, origem, aceito_em) values (null, 'termos_privacidade', 'v', 'tela_de_aceite', now() - interval '2190 days') returning id into co_velho;
  insert into public.consentimentos (user_id, tipo, versao, origem, aceito_em) values (null, 'termos_privacidade', 'v', 'tela_de_aceite', now() - interval '1 day') returning id into co_recente;

  -- 1) Só contando: nada some e nada muda.
  r1 := public.retencao_executar(prazos, false);
  select count(*) into n from public.casa_convites where id in (c_velho, c_usado, c_revog) ;
  res := res || 'contagem_nao_apaga=' || case when n = 3 and (r1 ->> 'apagou') = 'false'
    and (select descricao from public.solicitacoes_titular where id = s1) = 'texto s1' then 'ok' else 'FALHOU' end || ' ';

  -- 2) Apagando.
  r2 := public.retencao_executar(prazos, true);
  res := res || 'contagem_igual_ao_apagar=' || case when (r1 -> 'contagens') = (r2 -> 'contagens') and (r2 ->> 'apagou') = 'true' then 'ok' else 'FALHOU' end || ' ';

  select count(*) into n from public.casa_convites where id in (c_velho, c_usado, c_revog);
  res := res || 'convites=' || case when n = 0 and (select count(*) from public.casa_convites where id in (c_recente, c_ativo)) = 2 then 'ok' else 'FALHOU' end || ' ';
  res := res || 'codigos_tablet=' || case when not exists (select 1 from public.casa_tablet_codigos where id = t_velho) and exists (select 1 from public.casa_tablet_codigos where id = t_ativo) then 'ok' else 'FALHOU' end || ' ';
  res := res || 'cofre_lixeira=' || case when not exists (select 1 from public.cofre_itens where id = i_velho) and (select count(*) from public.cofre_itens where id in (i_recente, i_viva)) = 2 then 'ok' else 'FALHOU' end || ' ';
  res := res || 'tarefas=' || case when not exists (select 1 from public.quadro_tarefas where id = k_velha) and exists (select 1 from public.quadro_tarefas where id = k_recente) then 'ok' else 'FALHOU' end || ' ';
  res := res || 'pedidos_quadro=' || case when not exists (select 1 from public.quadro_pedidos where id = p_velho) and exists (select 1 from public.quadro_pedidos where id = p_recente) then 'ok' else 'FALHOU' end || ' ';

  select descricao, resposta into t, resp from public.solicitacoes_titular where id = s1;
  res := res || 'texto_do_pedido_limpo=' || case when t = '[texto removido]' and resp = '[texto removido]' then 'ok' else 'FALHOU' end || ' ';
  res := res || 'pedido_de_conta_viva_intacto=' || case when (select descricao from public.solicitacoes_titular where id = s3) = 'texto s3' then 'ok' else 'FALHOU' end || ' ';
  res := res || 'pedido_recente_intacto=' || case when (select descricao from public.solicitacoes_titular where id = s4) = 'texto s4' then 'ok' else 'FALHOU' end || ' ';
  res := res || 'provas_antigas_saem=' || case when not exists (select 1 from public.solicitacoes_titular where id = s2)
    and not exists (select 1 from public.exclusoes_conta where id = e_velha) and not exists (select 1 from public.consentimentos where id = co_velho) then 'ok' else 'FALHOU' end || ' ';
  res := res || 'provas_recentes_ficam=' || case when exists (select 1 from public.exclusoes_conta where id = e_recente) and exists (select 1 from public.consentimentos where id = co_recente) then 'ok' else 'FALHOU' end || ' ';

  select count(*) into n from public.retencao_execucoes where apagou = false and contagens = r1 -> 'contagens';
  res := res || 'registro_das_execucoes=' || case when n >= 1 and (select count(*) from public.retencao_execucoes where apagou = true) >= 1 then 'ok' else 'FALHOU' end || ' ';

  begin
    perform public.retencao_executar(jsonb_set(prazos, '{cofreLixeiraDias}', '0'), true);
    res := res || 'prazo_zero_recusado=FALHOU ';
  exception when others then res := res || 'prazo_zero_recusado=ok ';
  end;
  begin
    perform public.retencao_executar(prazos - 'provasDias', true);
    res := res || 'prazo_ausente_recusado=FALHOU ';
  exception when others then res := res || 'prazo_ausente_recusado=ok ';
  end;

  res := res || 'so_servico_executa=' || case when has_function_privilege('service_role', 'public.retencao_executar(jsonb, boolean)', 'execute')
    and not has_function_privilege('anon', 'public.retencao_executar(jsonb, boolean)', 'execute')
    and not has_function_privilege('authenticated', 'public.retencao_executar(jsonb, boolean)', 'execute') then 'ok' else 'FALHOU' end;

  raise exception 'RESULTADO: %', res;
end $$;
