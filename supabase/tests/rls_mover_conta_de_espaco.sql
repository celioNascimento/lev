-- Teste de mover conta entre espaços. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261201230000.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   previa_movs=2 previa_tags=1 previa_gastos=1 previa_pagamentos=1 previa_regras=1 previa_categorias=1 previa_nao_mexeu=ok
--   (previa_regras e previa_categorias somam também as regras e categorias REAIS da família que ainda não existem no destino;
--    na homologação de 01/12 deu 3 e 2: 2 regras e 1 categoria reais + as do teste. Isso é esperado, não é erro.)
--   exec_conta_no_destino=ok exec_movs_no_destino=2 exec_tag_desfeita=0 exec_gasto_desfeito=0 exec_pagamento_desligado=ok
--   exec_nota_regra_marca_foram=ok exec_cartao_ficou=ok regras_copiadas_e_origem_manteve=ok categoria_copiada=ok
--   repetir=negada: LEV: ... destino_inexistente=negada saque_ligado=negada navegador=negada reais_intactas=ok

do $$
declare
  v_familia uuid; v_user uuid; v_pessoal uuid;
  v_conta uuid; v_cartao uuid; v_t1 uuid; v_t2 uuid; v_tag uuid; v_proj uuid; v_tcartao uuid; v_trans_cartao uuid;
  v_antes int; v_depois int; previa jsonb; exec jsonb;
  casa_conta uuid; n_movs int; n_tags int; n_gastos int; n_pag text; n_nota int; n_regra_t int; n_marca int;
  casa_cartao uuid; n_regra_trecho_dest int; n_regra_trecho_orig int; n_cat int;
  repetir text; inexistente text; saque text; navegador text; previa_ok text;
begin
  select c.id into v_familia from public.casas c where c.tipo = 'familia' limit 1;
  select m.user_id into v_user from public.casa_membros m where m.casa_id = v_familia limit 1;
  select c.id into v_pessoal from public.casas c where c.tipo = 'pessoal' and c.dono_id = v_user;
  select count(*) into v_antes from public.transacoes_bancarias where casa_id = v_familia;

  -- Conta que vai mover (corrente) e um cartão que fica na família.
  insert into public.contas_bancarias (casa_id, tipo, nome, manual) values (v_familia, 'BANK', 'Teste mover', true) returning id into v_conta;
  insert into public.contas_bancarias (casa_id, tipo, nome, manual) values (v_familia, 'CREDIT', 'Cartão teste', true) returning id into v_cartao;
  insert into public.transacoes_bancarias (casa_id, conta_id, descricao, valor, tipo, data, manual) values (v_familia, v_conta, 'Teste um', -10, 'DEBIT', now(), true) returning id into v_t1;
  insert into public.transacoes_bancarias (casa_id, conta_id, descricao, valor, tipo, data, manual) values (v_familia, v_conta, 'Teste dois', -20, 'DEBIT', now(), true) returning id into v_t2;
  insert into public.transacoes_bancarias (casa_id, conta_id, descricao, valor, tipo, data, manual) values (v_familia, v_cartao, 'Compra cartão', -5, 'DEBIT', now(), true) returning id into v_tcartao;
  -- Ligações que se desfazem: tag e gasto de projeto.
  insert into public.tags (casa_id, nome) values (v_familia, 'Tag teste') returning id into v_tag;
  insert into public.tag_transacao (tag_id, transacao_id, casa_id) values (v_tag, v_t1, v_familia);
  insert into public.projetos (casa_id, nome, tipo) values (v_familia, 'Projeto teste', 'obra') returning id into v_proj;
  insert into public.projeto_gastos (casa_id, projeto_id, transacao_id) values (v_familia, v_proj, v_t2);
  -- Pagamento de fatura (na conta que move) apontando o cartão que fica na família.
  insert into public.ajustes_caixa (casa_id, transacao_id, tipo, mes, conta_id) values (v_familia, v_t1, 'mes_fatura', '2026-12', v_cartao);
  -- O que acompanha: observação, correção por compra, e o que é copiado: regra por nome e categoria própria.
  insert into public.notas_transacao (transacao_id, casa_id, nota) values (v_t1, v_familia, 'nota teste');
  insert into public.regras_categoria (casa_id, grupo, transacao_id) values (v_familia, 'Mercado', v_t2);
  insert into public.regras_categoria (casa_id, grupo, trecho) values (v_familia, 'Mercado', 'padaria do teste');
  insert into public.categorias_usuario (casa_id, nome) values (v_familia, 'Categoria teste');

  previa := public.mover_conta_de_espaco(v_conta, v_pessoal, false);
  select case when (select casa_id from public.contas_bancarias where id = v_conta) = v_familia
               and (select count(*) from public.tag_transacao where transacao_id = v_t1) = 1 then 'ok' else 'MEXEU (ruim)' end into previa_ok;

  -- Antes de executar: o saque ligado a outra conta bloqueia.
  insert into public.transferencias_internas (casa_id, transacao_id, contrapartida_id) values (v_familia, v_t1, v_tcartao);
  begin
    perform public.mover_conta_de_espaco(v_conta, v_pessoal, true);
    saque := 'PERMITIDA (ruim)';
  exception when others then saque := case when sqlerrm like 'LEV:%' then 'negada' else 'erro estranho: ' || sqlerrm end;
  end;
  delete from public.transferencias_internas where transacao_id = v_t1;

  begin
    perform public.mover_conta_de_espaco(v_conta, gen_random_uuid(), true);
    inexistente := 'PERMITIDA (ruim)';
  exception when others then inexistente := case when sqlerrm like 'LEV:%' then 'negada' else 'erro estranho: ' || sqlerrm end;
  end;

  exec := public.mover_conta_de_espaco(v_conta, v_pessoal, true);

  select casa_id into casa_conta from public.contas_bancarias where id = v_conta;
  select count(*) into n_movs from public.transacoes_bancarias where conta_id = v_conta and casa_id = v_pessoal;
  select count(*) into n_tags from public.tag_transacao where transacao_id in (v_t1, v_t2);
  select count(*) into n_gastos from public.projeto_gastos where transacao_id in (v_t1, v_t2);
  select case when (select conta_id from public.ajustes_caixa where transacao_id = v_t1) is null then 'ok' else 'AINDA LIGADO (ruim)' end into n_pag;
  select count(*) into n_nota from public.notas_transacao where transacao_id = v_t1 and casa_id = v_pessoal;
  select count(*) into n_regra_t from public.regras_categoria where transacao_id = v_t2 and casa_id = v_pessoal;
  select count(*) into n_marca from public.ajustes_caixa where transacao_id = v_t1 and casa_id = v_pessoal;
  select casa_id into casa_cartao from public.contas_bancarias where id = v_cartao;
  select count(*) into n_regra_trecho_dest from public.regras_categoria where casa_id = v_pessoal and trecho = 'padaria do teste';
  select count(*) into n_regra_trecho_orig from public.regras_categoria where casa_id = v_familia and trecho = 'padaria do teste';
  select count(*) into n_cat from public.categorias_usuario where casa_id = v_pessoal and nome = 'Categoria teste';

  begin
    perform public.mover_conta_de_espaco(v_conta, v_pessoal, true);
    repetir := 'PERMITIDA (ruim)';
  exception when others then repetir := 'negada: ' || sqlerrm;
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    perform public.mover_conta_de_espaco(v_conta, v_familia, true);
    navegador := 'PERMITIDA (ruim)';
  exception when others then navegador := 'negada';
  end;
  execute 'reset role';

  select count(*) into v_depois from public.transacoes_bancarias where casa_id = v_familia;

  raise exception 'RESULTADO previa_movs=% previa_tags=% previa_gastos=% previa_pagamentos=% previa_regras=% previa_categorias=% previa_nao_mexeu=% exec_conta_no_destino=% exec_movs_no_destino=% exec_tag_desfeita=% exec_gasto_desfeito=% exec_pagamento_desligado=% exec_nota_regra_marca_foram=% exec_cartao_ficou=% regras_copiadas_e_origem_manteve=% categoria_copiada=% repetir=% destino_inexistente=% saque_ligado=% navegador=% reais_intactas=%',
    previa->>'movimentacoes', previa->>'tags_desfeitas', previa->>'gastos_projeto_desfeitos', previa->>'pagamentos_desligados', previa->>'regras_copiadas', previa->>'categorias_copiadas', previa_ok,
    case when casa_conta = v_pessoal then 'ok' else 'NAO (ruim)' end, n_movs, n_tags, n_gastos, n_pag,
    case when n_nota = 1 and n_regra_t = 1 and n_marca = 1 then 'ok' else format('nota=%s regra=%s ajuste=%s (ruim)', n_nota, n_regra_t, n_marca) end,
    case when casa_cartao = v_familia then 'ok' else 'NAO (ruim)' end,
    case when n_regra_trecho_dest = 1 and n_regra_trecho_orig = 1 then 'ok' else format('dest=%s orig=%s (ruim)', n_regra_trecho_dest, n_regra_trecho_orig) end,
    case when n_cat = 1 then 'ok' else 'NAO (ruim)' end,
    repetir, inexistente, saque, navegador,
    case when v_depois = v_antes + 1 then 'ok' else format('antes=%s depois=%s', v_antes, v_depois) end;
end
$$;
