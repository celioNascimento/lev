-- Teste de acesso (RLS) e da função de consolidar lançamento manual × banco. Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membro_aal2=2 membro_aal1=0 estranho_aal2=0 anon_erro(-2)=-2 escrita_membro=negada: ... executar_funcao_membro=negada: ...
--   previa=false manual_apagado=true marcado=1 categoria_no_banco=1 herda_categoria=1

do $$
declare
  v_casa uuid; v_user uuid; v_conta uuid; v_manual uuid; v_banco uuid; v_banco2 uuid; v_manual2 uuid;
  n_aal2 int; n_aal1 int; n_estranho int; n_anon int; escrita text; funcao text;
  v_previa jsonb; v_exec jsonb; v_apagado boolean; v_marcado int; v_categoria int;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;

  insert into public.contas_bancarias (casa_id, tipo, nome, saldo, manual) values (v_casa, 'BANK', 'teste-conciliacao', 0, true) returning id into v_conta;
  insert into public.transacoes_bancarias (casa_id, conta_id, descricao, valor, tipo, data, manual)
    values (v_casa, v_conta, 'teste manual', -42.50, 'DEBIT', '2026-12-10T12:00:00-03:00', true) returning id into v_manual;
  insert into public.transacoes_bancarias (casa_id, conta_id, pluggy_id, descricao, valor, tipo, data, manual)
    values (v_casa, v_conta, 'teste-conc-1', 'teste banco', -42.50, 'DEBIT', '2026-12-12T09:00:00-03:00', false) returning id into v_banco;
  insert into public.transacoes_bancarias (casa_id, conta_id, pluggy_id, descricao, valor, tipo, data, manual)
    values (v_casa, v_conta, 'teste-conc-2', 'teste banco 2', -9.90, 'DEBIT', '2026-12-12T09:00:00-03:00', false) returning id into v_banco2;
  insert into public.transacoes_bancarias (casa_id, conta_id, descricao, valor, tipo, data, manual)
    values (v_casa, v_conta, 'teste manual 2', -9.90, 'DEBIT', '2026-12-12T12:00:00-03:00', true) returning id into v_manual2;
  insert into public.regras_categoria (casa_id, grupo, transacao_id) values (v_casa, 'Mercado', v_manual);

  insert into public.pares_recusados (casa_id, manual_id, banco_id) values (v_casa, v_manual2, v_banco);
  insert into public.lancamentos_consolidados (banco_id, casa_id) values (v_banco2, v_casa);

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select (select count(*) from public.pares_recusados where manual_id = v_manual2) + (select count(*) from public.lancamentos_consolidados where banco_id = v_banco2) into n_aal2;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select (select count(*) from public.pares_recusados where manual_id = v_manual2) + (select count(*) from public.lancamentos_consolidados where banco_id = v_banco2) into n_aal1;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select (select count(*) from public.pares_recusados where manual_id = v_manual2) + (select count(*) from public.lancamentos_consolidados where banco_id = v_banco2) into n_estranho;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.pares_recusados (casa_id, manual_id, banco_id) values (v_casa, v_manual, v_banco2);
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  begin
    perform public.consolidar_lancamento_manual(v_casa, v_manual, v_banco, true);
    funcao := 'PERMITIDA (ruim)';
  exception when others then funcao := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.pares_recusados;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';

  -- A função de verdade (aqui roda como dono do banco, como a chave de serviço): primeiro a prévia, depois a execução.
  v_previa := public.consolidar_lancamento_manual(v_casa, v_manual, v_banco, false);
  v_exec := public.consolidar_lancamento_manual(v_casa, v_manual, v_banco, true);
  select not exists (select 1 from public.transacoes_bancarias where id = v_manual) into v_apagado;
  select count(*) into v_marcado from public.lancamentos_consolidados where banco_id = v_banco;
  select count(*) into v_categoria from public.regras_categoria where transacao_id = v_banco and grupo = 'Mercado';

  raise exception 'RESULTADO membro_aal2=% membro_aal1=% estranho_aal2=% anon_erro(-2)=% escrita_membro=% executar_funcao_membro=% previa=% manual_apagado=% marcado=% categoria_no_banco=% herda_categoria=%',
    n_aal2, n_aal1, n_estranho, n_anon, escrita, funcao, (v_previa ->> 'executado'), v_apagado, v_marcado, v_categoria, (v_exec -> 'herda' ->> 'categoria');
end
$$;
