-- Teste das colunas novas de contas a pagar (da saída). Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   padrao_no_cartao=false origem_duplicada=negada: ... membro_aal2=1 estranho_aal2=0

do $$
declare
  v_casa uuid; v_user uuid; v_tx uuid; v_conta uuid;
  padrao boolean; dup text; n_membro int; n_estranho int;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  select t.id into v_tx from public.transacoes_bancarias t limit 1;
  insert into public.contas_a_pagar (casa_id, nome, grupo, recorrencia, dia, valor_estimado, inicio, transacao_origem_id)
    values (v_casa, 'teste-origem', 'Moradia', 'mensal', 10, 100, '2026-12', v_tx) returning id, no_cartao into v_conta, padrao;
  begin
    insert into public.contas_a_pagar (casa_id, nome, grupo, recorrencia, dia, valor_estimado, inicio, transacao_origem_id)
      values (v_casa, 'teste-origem-2', 'Moradia', 'mensal', 10, 100, '2026-12', v_tx);
    dup := 'PERMITIDA (ruim)';
  exception when unique_violation then dup := 'negada: ' || sqlerrm;
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_membro from public.contas_a_pagar where id = v_conta;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.contas_a_pagar where id = v_conta;
  execute 'reset role';
  raise exception 'RESULTADO padrao_no_cartao=% origem_duplicada=% membro_aal2=% estranho_aal2=%', padrao, dup, n_membro, n_estranho;
end
$$;
