-- Teste de acesso (RLS) e da função dividir_lancamento (divisões de lançamentos em várias categorias).
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration 20261203000000_dividir_lancamentos.
-- Usa lançamentos que já existem, mas termina com um erro DE PROPÓSITO, que desfaz tudo (nada fica gravado). Esperado:
--   membro_aal2=4 membro_aal1=0 estranho_aal2=0 anon_erro(-2)=-2 escrita_membro=negada: ... funcao_pelo_membro=negada: ...
--   previa_gravou=0 soma_errada=negada: ... natureza_errada=negada: ... uma_parte=negada: ... tudo_ou_nada=0 gravou=2 soma_gravada=<total>
--   regravar=2 (substitui, não duplica) chave_parcela=2 apagar_transacao_leva_divisao=0

do $$
declare
  v_casa uuid; v_user uuid; v_entrada uuid; v_total numeric; v_conta uuid;
  n_aal2 int; n_aal1 int; n_estranho int; n_anon int; n_previa int; n_tudo int; n_gravou int; n_regravou int; n_chave int; n_apagou int;
  v_soma numeric;
  escrita text; funcao text; errada text; natureza text; uma text;
  v_partes jsonb;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  select t.id, abs(t.valor), t.conta_id into v_entrada, v_total, v_conta
    from public.transacoes_bancarias t join public.contas_bancarias c on c.id = t.conta_id
   where t.casa_id = v_casa and c.tipo = 'BANK' and t.valor > 0
     and not exists (select 1 from public.transferencias_internas ti where ti.transacao_id = t.id or ti.contrapartida_id = t.id)
   order by t.data desc limit 1;
  v_partes := jsonb_build_array(
    jsonb_build_object('grupo', 'teste-rls-a', 'natureza', 'renda', 'valor', 0.01),
    jsonb_build_object('grupo', 'teste-rls-b', 'natureza', 'renda', 'valor', v_total - 0.01));

  -- Prévia: valida e não grava.
  perform public.dividir_lancamento(v_entrada, v_partes, null, false);
  select count(*) into n_previa from public.divisoes_transacao where transacao_id = v_entrada;

  -- Soma errada, natureza errada (gasto numa entrada) e uma parte só: negadas.
  begin
    perform public.dividir_lancamento(v_entrada, jsonb_build_array(jsonb_build_object('grupo', 'a', 'natureza', 'renda', 'valor', 0.01), jsonb_build_object('grupo', 'b', 'natureza', 'renda', 'valor', 0.01)), null, true);
    errada := 'PERMITIDA (ruim)';
  exception when others then errada := 'negada: ' || sqlerrm;
  end;
  begin
    perform public.dividir_lancamento(v_entrada, jsonb_build_array(jsonb_build_object('grupo', 'a', 'natureza', 'gasto', 'valor', 0.01), jsonb_build_object('grupo', 'b', 'natureza', 'gasto', 'valor', v_total - 0.01)), null, true);
    natureza := 'PERMITIDA (ruim)';
  exception when others then natureza := 'negada: ' || sqlerrm;
  end;
  begin
    perform public.dividir_lancamento(v_entrada, jsonb_build_array(jsonb_build_object('grupo', 'a', 'natureza', 'renda', 'valor', v_total)), null, true);
    uma := 'PERMITIDA (ruim)';
  exception when others then uma := 'negada: ' || sqlerrm;
  end;

  -- Tudo ou nada: segunda parte inválida não pode deixar a primeira gravada.
  begin
    perform public.dividir_lancamento(v_entrada, jsonb_build_array(jsonb_build_object('grupo', 'a', 'natureza', 'renda', 'valor', v_total), jsonb_build_object('grupo', '', 'natureza', 'renda', 'valor', 1)), null, true);
  exception when others then null;
  end;
  select count(*) into n_tudo from public.divisoes_transacao where transacao_id = v_entrada;

  -- Gravar de verdade, regravar (substitui) e dividir como compra parcelada (chave).
  perform public.dividir_lancamento(v_entrada, v_partes, null, true);
  select count(*), sum(valor) into n_gravou, v_soma from public.divisoes_transacao where transacao_id = v_entrada;
  perform public.dividir_lancamento(v_entrada, v_partes, null, true);
  select count(*) into n_regravou from public.divisoes_transacao where transacao_id = v_entrada;
  perform public.dividir_lancamento(v_entrada, v_partes, 'teste-rls|3|' || v_conta::text, true);
  select count(*) into n_chave from public.divisoes_transacao where chave_parcela = 'teste-rls|3|' || v_conta::text;

  -- Acesso: membro com 2º fator vê as divisões; sem 2º fator, estranho e anon não; ninguém escreve nem chama a função.
  perform public.dividir_lancamento(v_entrada, v_partes, null, true);
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_aal2 from public.divisoes_transacao where transacao_id = v_entrada or chave_parcela = 'teste-rls|3|' || v_conta::text;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.divisoes_transacao where transacao_id = v_entrada;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.divisoes_transacao where transacao_id = v_entrada;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.divisoes_transacao (casa_id, transacao_id, ordem, grupo, natureza, valor, base) values (v_casa, v_entrada, 9, 'x', 'renda', 1, 1);
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  begin
    perform public.dividir_lancamento(v_entrada, v_partes, null, true);
    funcao := 'PERMITIDA (ruim)';
  exception when others then funcao := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.divisoes_transacao;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';

  -- Apagar o lançamento leva a divisão dele (a de compra parcelada segue a chave).
  delete from public.divisoes_transacao where chave_parcela = 'teste-rls|3|' || v_conta::text;
  delete from public.ajustes_caixa where transacao_id = v_entrada;
  delete from public.transacoes_bancarias where id = v_entrada;
  select count(*) into n_apagou from public.divisoes_transacao where transacao_id = v_entrada;

  raise exception 'RESULTADO membro_aal2=% membro_aal1=% estranho_aal2=% anon_erro(-2)=% escrita_membro=% funcao_pelo_membro=% previa_gravou=% soma_errada=% natureza_errada=% uma_parte=% tudo_ou_nada=% gravou=% soma_gravada=% (total %) regravar=% chave_parcela=% apagar_transacao_leva_divisao=%',
    n_aal2, n_aal1, n_estranho, n_anon, escrita, funcao, n_previa, errada, natureza, uma, n_tudo, n_gravou, v_soma, v_total, n_regravou, n_chave, n_apagou;
end
$$;
