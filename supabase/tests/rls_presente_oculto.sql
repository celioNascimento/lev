-- Teste de acesso (RLS) e das funções do "presente oculto" (lançamento oculto de um membro até uma data).
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration 20261203230000_presente_oculto.
-- Precisa de uma casa FAMÍLIA com 2 ou mais membros. Cria lançamentos de teste e termina com um erro DE PROPÓSITO,
-- que desfaz tudo (nada fica gravado). Esperado (cada item abaixo, nesta ordem):
--   previa_gravou=0 | oculto_aal2=0 | dono_aal2=1 | oculto_aal1=0 | estranho=0 | outro_membro_nao_oculto=1 | reservado_oculto=1 (sem nome nem categoria)
--   reservado_dono=0 | nota_oculto=0 nota_dono=1 | serie_marcou=1 | serie_herdou_parcela_nova=sim | serie_oculto_ve=0 | reaparece_depois_da_data=1
--   escrita_membro=negada | funcao_pelo_membro=negada | anon_erro(-2)=-2 | outro_nao_mostra=negada | dono_mostra_marcas_restantes=0
--   data_passada=negada | pagamento_fatura=negada | casa_pessoal=negada

do $$
declare
  v_casa uuid; v_dono uuid; v_outro uuid; v_conta uuid; v_conta_tipo text;
  v_tx uuid; v_p1 uuid; v_p2 uuid; v_p3 uuid; v_pag uuid;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_res jsonb; n_previa int; n_oculto int; n_dono int; n_aal1 int; n_estranho int; n_outro int; n_res_oculto int; n_res_dono int;
  n_nota_oculto int; n_nota_dono int; n_serie int; n_depois int; n_anon int; n_marca int;
  v_desc text; v_cat text; v_herdou text; v_serie text;
  escrita text; funcao text; naomostra text; passada text; pagamento text; pessoal text; v_pessoal uuid; v_conta_pessoal uuid; v_tx_pessoal uuid; v_serie_marcou int;
begin
  select m.casa_id into v_casa
    from public.casa_membros m join public.casas c on c.id = m.casa_id
   where c.tipo = 'familia'
   group by m.casa_id having count(*) >= 2 limit 1;
  if v_casa is null then
    raise exception 'RESULTADO precisa de uma casa família com 2 ou mais membros para testar.';
  end if;
  select user_id into v_dono from public.casa_membros where casa_id = v_casa order by criado_em limit 1;
  select user_id into v_outro from public.casa_membros where casa_id = v_casa and user_id <> v_dono order by criado_em limit 1;
  select c.id, c.tipo into v_conta, v_conta_tipo from public.contas_bancarias c where c.casa_id = v_casa order by c.tipo limit 1;
  if v_conta is null then
    raise exception 'RESULTADO a casa família precisa de ao menos uma conta para testar.';
  end if;

  -- Lançamentos de teste: um à vista e duas parcelas da mesma compra (1/3 e 2/3 chega depois) + um "pagamento de fatura".
  insert into public.transacoes_bancarias (casa_id, conta_id, pluggy_id, descricao, valor, tipo, data, categoria)
  values (v_casa, v_conta, 'teste-oculta-1', 'TESTE-RLS-PRESENTE', 10, 'DEBIT', now(), 'Shopping') returning id into v_tx;
  insert into public.transacoes_bancarias (casa_id, conta_id, pluggy_id, descricao, valor, tipo, data, categoria)
  values (v_casa, v_conta, 'teste-oculta-p1', 'TESTE-RLS-PARCELADA 1/3', 20, 'DEBIT', now(), 'Shopping') returning id into v_p1;
  insert into public.transacoes_bancarias (casa_id, conta_id, pluggy_id, descricao, valor, tipo, data, categoria)
  values (v_casa, v_conta, 'teste-oculta-pag', 'TESTE-RLS-PAGAMENTO', 30, 'DEBIT', now(), 'Credit card payment') returning id into v_pag;
  insert into public.notas_transacao (transacao_id, casa_id, nota) values (v_tx, v_casa, 'nota-secreta-teste');

  -- Prévia: valida e não grava. Depois grava de verdade (oculto do "outro", até daqui a 10 dias).
  perform public.ocultar_lancamento(v_tx, v_dono, false, array[v_outro], v_hoje + 10, null, false);
  select count(*) into n_previa from public.ocultacoes_transacao where casa_id = v_casa and criada_por = v_dono;
  v_res := public.ocultar_lancamento(v_tx, v_dono, false, array[v_outro], v_hoje + 10, null, true);
  n_marca := (v_res ->> 'lancamentos')::int;

  -- Datas inválidas, pagamento de fatura e casa pessoal: negados.
  begin
    perform public.ocultar_lancamento(v_tx, v_dono, true, '{}', v_hoje, null, true);
    passada := 'PERMITIDA (ruim)';
  exception when others then passada := 'negada';
  end;
  begin
    perform public.ocultar_lancamento(v_pag, v_dono, true, '{}', v_hoje + 5, null, true);
    pagamento := 'PERMITIDA (ruim)';
  exception when others then pagamento := 'negada';
  end;
  -- Casa pessoal (só da pessoa): não se oculta.
  select id into v_pessoal from public.casas where tipo = 'pessoal' and dono_id = v_dono;
  if v_pessoal is null then
    insert into public.casas (nome, tipo, dono_id) values ('teste-rls-pessoal', 'pessoal', v_dono) returning id into v_pessoal;
  end if;
  insert into public.casa_membros (casa_id, user_id) values (v_pessoal, v_dono) on conflict do nothing;
  insert into public.contas_bancarias (casa_id, tipo, nome, manual) values (v_pessoal, 'BANK', 'teste-rls-pessoal', true) returning id into v_conta_pessoal;
  insert into public.transacoes_bancarias (casa_id, conta_id, pluggy_id, descricao, valor, tipo, data)
  values (v_pessoal, v_conta_pessoal, 'teste-oculta-pessoal', 'TESTE-RLS-PESSOAL', 5, 'DEBIT', now()) returning id into v_tx_pessoal;
  begin
    perform public.ocultar_lancamento(v_tx_pessoal, v_dono, true, '{}', v_hoje + 5, null, true);
    pessoal := 'PERMITIDA (ruim)';
  exception when others then pessoal := 'negada';
  end;

  -- Acesso do dono (vê), do oculto (não vê nada: linha, nota nem rastro) e de estranho, aal1 e anon.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_outro, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_oculto from public.transacoes_bancarias where id = v_tx;
  select count(*) into n_nota_oculto from public.notas_transacao where transacao_id = v_tx;
  select count(*) into n_res_oculto from public.lancamentos_reservados(now() - interval '1 day') r where r.id = v_tx;
  select count(*) into n_marca from public.ocultacoes_transacao;  -- quem está oculto não lê as ocultações
  perform set_config('request.jwt.claims', json_build_object('sub', v_dono, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_dono from public.transacoes_bancarias where id = v_tx;
  select count(*) into n_nota_dono from public.notas_transacao where transacao_id = v_tx;
  select count(*) into n_res_dono from public.lancamentos_reservados(now() - interval '1 day') r where r.id = v_tx;
  perform set_config('request.jwt.claims', json_build_object('sub', v_outro, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.transacoes_bancarias where id = v_tx;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.transacoes_bancarias where id = v_tx;
  -- Um lançamento NÃO oculto continua visível ao outro membro.
  perform set_config('request.jwt.claims', json_build_object('sub', v_outro, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_outro from public.transacoes_bancarias where id = v_pag;
  -- Escrita e funções do servidor: negadas para o membro.
  begin
    update public.transacoes_bancarias set oculta_id = null where id = v_tx;
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', v_dono, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    perform public.ocultar_lancamento(v_tx, v_dono, true, '{}', v_hoje + 5, null, true);
    funcao := 'PERMITIDA (ruim)';
  exception when others then funcao := 'negada';
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.ocultacoes_transacao;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';

  -- Só quem marcou mostra de novo.
  begin
    perform public.mostrar_lancamento(v_tx, v_outro);
    naomostra := 'PERMITIDA (ruim)';
  exception when others then naomostra := 'negada';
  end;

  -- Série: marcar a parcela 1/3 oculta a série; a parcela 2/3, que chega depois, já nasce oculta.
  v_res := public.ocultar_lancamento(v_p1, v_dono, true, '{}', v_hoje + 20, null, true);
  v_serie_marcou := (v_res ->> 'lancamentos')::int;
  insert into public.transacoes_bancarias (casa_id, conta_id, pluggy_id, descricao, valor, tipo, data, categoria)
  values (v_casa, v_conta, 'teste-oculta-p2', 'TESTE-RLS-PARCELADA 2/3', 20, 'DEBIT', now(), 'Shopping') returning id into v_p2;
  v_herdou := case when (select oculta_id from public.transacoes_bancarias where id = v_p2) is not null then 'sim' else 'NAO (ruim)' end;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_outro, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_serie from public.transacoes_bancarias where id in (v_p1, v_p2);  -- esperado 0 (aqui o oculto não vê nenhuma)
  execute 'reset role';
  v_serie := n_serie::text;

  -- Reaparece sozinha: depois da data (simulada recuando a data da ocultação), o oculto volta a ver.
  update public.ocultacoes_transacao set ate = v_hoje where id = (select oculta_id from public.transacoes_bancarias where id = v_tx);
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_outro, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_depois from public.transacoes_bancarias where id = v_tx;
  execute 'reset role';

  -- O dono mostra de novo e a marca some.
  perform public.mostrar_lancamento(v_p1, v_dono);
  select count(*) into n_marca from public.transacoes_bancarias where id in (v_p1, v_p2) and oculta_id is not null;

  raise exception 'RESULTADO previa_gravou=% oculto_aal2=% (esperado 0) dono_aal2=% (1) oculto_aal1=% (0) estranho=% (0) outro_membro_nao_oculto=% (1) reservado_oculto=% (1) reservado_dono=% (0) nota_oculto=% (0) nota_dono=% (1) serie_marcou=% (1, a 2/3 ainda nao existia) serie_herdou_parcela_nova=% serie_oculto_ve=% (0) reaparece_depois_da_data=% (1) escrita_membro=% funcao_pelo_membro=% anon_erro(-2)=% outro_nao_mostra=% dono_mostra_marcas_restantes=% (0) data_passada=% pagamento_fatura=% casa_pessoal=%',
    n_previa, n_oculto, n_dono, n_aal1, n_estranho, n_outro, n_res_oculto, n_res_dono, n_nota_oculto, n_nota_dono, v_serie_marcou, v_herdou, v_serie, n_depois, escrita, funcao, n_anon, naomostra, n_marca, passada, pagamento, pessoal;
end
$$;
