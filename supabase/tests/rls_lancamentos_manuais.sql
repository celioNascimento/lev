-- Teste (RLS e regras) das contas e lançamentos manuais. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membro_aal2=1 membro_aal1=0 estranho_aal2=0 anon_erro(-2)=-2 escrita_membro=negada: ...
--   conta_manual_com_conexao=negada nome_repetido=negado banco_sem_pluggy_id=negada

do $$
declare
  v_casa uuid; v_user uuid; v_conta uuid; v_conexao uuid;
  n_aal2 int; n_aal1 int; n_estranho int; n_anon int;
  escrita text; com_conexao text; repetido text; sync text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  select id into v_conexao from public.conexoes_bancarias limit 1;
  insert into public.contas_bancarias (casa_id, tipo, nome, saldo, manual) values (v_casa, 'BANK', 'teste-rls-carteira', 100, true) returning id into v_conta;
  insert into public.transacoes_bancarias (casa_id, conta_id, descricao, valor, tipo, data, manual)
    values (v_casa, v_conta, 'teste-rls-padaria', -12.5, 'DEBIT', now(), true);

  begin
    insert into public.contas_bancarias (casa_id, conexao_id, tipo, nome, manual) values (v_casa, v_conexao, 'BANK', 'teste-rls-x', true);
    com_conexao := 'PERMITIDA (ruim)';
  exception when check_violation then com_conexao := 'negada';
  end;
  begin
    insert into public.contas_bancarias (casa_id, tipo, nome, manual) values (v_casa, 'BANK', 'TESTE-RLS-CARTEIRA', true);
    repetido := 'PERMITIDO (ruim)';
  exception when unique_violation then repetido := 'negado';
  end;
  -- linha do banco (não manual) continua exigindo pluggy_id
  begin
    insert into public.transacoes_bancarias (casa_id, conta_id, descricao, valor, tipo, data) values (v_casa, v_conta, 'teste-sem-pluggy', -1, 'DEBIT', now());
    sync := 'PERMITIDA (ruim)';
  exception when check_violation then sync := 'negada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_aal2 from public.transacoes_bancarias where conta_id = v_conta;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.transacoes_bancarias where conta_id = v_conta;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.transacoes_bancarias where conta_id = v_conta;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.transacoes_bancarias (casa_id, conta_id, descricao, valor, tipo, data, manual) values (v_casa, v_conta, 'teste-rls-2', -1, 'DEBIT', now(), true);
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.transacoes_bancarias;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';
  raise exception 'RESULTADO membro_aal2=% membro_aal1=% estranho_aal2=% anon_erro(-2)=% escrita_membro=% conta_manual_com_conexao=% nome_repetido=% banco_sem_pluggy_id=%', n_aal2, n_aal1, n_estranho, n_anon, escrita, com_conexao, repetido, sync;
end
$$;
