-- Teste de mover projeto entre espaços. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261201233000.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   previa_itens=2 previa_previstos=2 previa_notas=1 previa_links=1 previa_gastos=1 previa_nao_mexeu=ok
--   exec_projeto_no_destino=ok exec_itens_no_destino=2 exec_previstos_no_destino=2 exec_notas_no_destino=1 exec_links_no_destino=1
--   exec_gasto_desfeito=0 compra_continua_na_familia=ok repetir=negada: LEV: ... destino_inexistente=negada projeto_inexistente=negada
--   navegador=negada reais_intactas=ok

do $$
declare
  v_familia uuid; v_user uuid; v_pessoal uuid;
  v_proj uuid; v_i1 uuid; v_i2 uuid; v_conta uuid; v_t uuid;
  v_antes_proj int; v_depois_proj int; previa jsonb; exec jsonb;
  previa_ok text; casa_proj uuid; n_itens int; n_prev int; n_notas int; n_links int; n_gastos int; compra_ok text;
  repetir text; inexistente text; proj_inexistente text; navegador text;
begin
  select c.id into v_familia from public.casas c where c.tipo = 'familia' limit 1;
  select m.user_id into v_user from public.casa_membros m where m.casa_id = v_familia limit 1;
  select c.id into v_pessoal from public.casas c where c.tipo = 'pessoal' and c.dono_id = v_user;
  select count(*) into v_antes_proj from public.projetos where casa_id = v_familia;

  insert into public.projetos (casa_id, nome, tipo) values (v_familia, 'Projeto teste mover', 'obra') returning id into v_proj;
  insert into public.projeto_itens (casa_id, projeto_id, nome) values (v_familia, v_proj, 'Piso') returning id into v_i1;
  insert into public.projeto_itens (casa_id, projeto_id, nome) values (v_familia, v_proj, 'Tinta') returning id into v_i2;
  insert into public.projeto_previsto (casa_id, item_id, mes, valor) values (v_familia, v_i1, '2027-01', 100);
  insert into public.projeto_previsto (casa_id, item_id, mes, valor) values (v_familia, v_i2, '2027-02', 50);
  insert into public.projeto_notas_mes (casa_id, projeto_id, mes, nota) values (v_familia, v_proj, '2027-01', 'nota teste');
  insert into public.projeto_item_links (casa_id, item_id, titulo, url, preco) values (v_familia, v_i1, 'Modelo teste', 'https://exemplo.com/piso', 90);

  -- Uma compra marcada como do projeto: a marca se desfaz, a compra continua onde está.
  insert into public.contas_bancarias (casa_id, tipo, nome, manual) values (v_familia, 'BANK', 'Conta teste projeto', true) returning id into v_conta;
  insert into public.transacoes_bancarias (casa_id, conta_id, descricao, valor, tipo, data, manual) values (v_familia, v_conta, 'Compra do projeto', -30, 'DEBIT', now(), true) returning id into v_t;
  insert into public.projeto_gastos (casa_id, projeto_id, item_id, transacao_id) values (v_familia, v_proj, v_i1, v_t);

  previa := public.mover_projeto_de_espaco(v_proj, v_pessoal, false);
  select case when (select casa_id from public.projetos where id = v_proj) = v_familia
               and (select count(*) from public.projeto_gastos where projeto_id = v_proj) = 1
               and (select count(*) from public.projeto_itens where projeto_id = v_proj and casa_id = v_familia) = 2
         then 'ok' else 'MEXEU (ruim)' end into previa_ok;

  begin
    perform public.mover_projeto_de_espaco(v_proj, gen_random_uuid(), true);
    inexistente := 'PERMITIDA (ruim)';
  exception when others then inexistente := case when sqlerrm like 'LEV:%' then 'negada' else 'erro estranho: ' || sqlerrm end;
  end;

  begin
    perform public.mover_projeto_de_espaco(gen_random_uuid(), v_pessoal, true);
    proj_inexistente := 'PERMITIDA (ruim)';
  exception when others then proj_inexistente := case when sqlerrm like 'LEV:%' then 'negada' else 'erro estranho: ' || sqlerrm end;
  end;

  exec := public.mover_projeto_de_espaco(v_proj, v_pessoal, true);

  select casa_id into casa_proj from public.projetos where id = v_proj;
  select count(*) into n_itens from public.projeto_itens where projeto_id = v_proj and casa_id = v_pessoal;
  select count(*) into n_prev from public.projeto_previsto where item_id in (v_i1, v_i2) and casa_id = v_pessoal;
  select count(*) into n_notas from public.projeto_notas_mes where projeto_id = v_proj and casa_id = v_pessoal;
  select count(*) into n_links from public.projeto_item_links where item_id = v_i1 and casa_id = v_pessoal;
  select count(*) into n_gastos from public.projeto_gastos where projeto_id = v_proj;
  select case when (select casa_id from public.transacoes_bancarias where id = v_t) = v_familia then 'ok' else 'MUDOU (ruim)' end into compra_ok;

  begin
    perform public.mover_projeto_de_espaco(v_proj, v_pessoal, true);
    repetir := 'PERMITIDA (ruim)';
  exception when others then repetir := 'negada: ' || sqlerrm;
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    perform public.mover_projeto_de_espaco(v_proj, v_familia, true);
    navegador := 'PERMITIDA (ruim)';
  exception when others then navegador := 'negada';
  end;
  execute 'reset role';

  select count(*) into v_depois_proj from public.projetos where casa_id = v_familia;

  raise exception 'RESULTADO previa_itens=% previa_previstos=% previa_notas=% previa_links=% previa_gastos=% previa_nao_mexeu=% exec_projeto_no_destino=% exec_itens_no_destino=% exec_previstos_no_destino=% exec_notas_no_destino=% exec_links_no_destino=% exec_gasto_desfeito=% compra_continua_na_familia=% repetir=% destino_inexistente=% projeto_inexistente=% navegador=% reais_intactas=%',
    previa->>'itens', previa->>'previstos', previa->>'notas', previa->>'links', previa->>'gastos_desfeitos', previa_ok,
    case when casa_proj = v_pessoal then 'ok' else 'NAO (ruim)' end, n_itens, n_prev, n_notas, n_links, n_gastos, compra_ok,
    repetir, inexistente, proj_inexistente, navegador,
    -- Sobrou na família só o que já era dela antes (o projeto de teste saiu para o espaço pessoal).
    case when v_depois_proj = v_antes_proj then 'ok' else format('antes=%s depois=%s', v_antes_proj, v_depois_proj) end;
end
$$;
