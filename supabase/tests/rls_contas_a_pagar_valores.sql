-- Teste de acesso (RLS) dos valores do mês das contas. Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration 20261228170000_contas_valor_do_mes.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membro_aal2=1 membro_aal1=0 estranho_aal2=0 anon_erro(-2)=-2 escrita_membro=negada: ... apaga_conta_leva_junto=0

do $$
declare
  v_casa uuid; v_user uuid; v_conta uuid;
  n_aal2 int; n_aal1 int; n_estranho int; n_anon int; n_depois int; escrita text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros where papel = 'adulto' limit 1;
  insert into public.contas_a_pagar (casa_id, nome, grupo, recorrencia, dia, valor_estimado, inicio)
    values (v_casa, 'teste-rls', 'Moradia', 'mensal', 10, 100, '2026-12') returning id into v_conta;
  insert into public.contas_a_pagar_valores (conta_id, casa_id, competencia, valor)
    values (v_conta, v_casa, '2027-01', 90.5);

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_aal2 from public.contas_a_pagar_valores where conta_id = v_conta;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.contas_a_pagar_valores where conta_id = v_conta;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.contas_a_pagar_valores where conta_id = v_conta;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.contas_a_pagar_valores (conta_id, casa_id, competencia, valor) values (v_conta, v_casa, '2027-02', 80);
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.contas_a_pagar_valores;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';
  delete from public.contas_a_pagar where id = v_conta;
  select count(*) into n_depois from public.contas_a_pagar_valores where conta_id = v_conta;
  raise exception 'RESULTADO membro_aal2=% membro_aal1=% estranho_aal2=% anon_erro(-2)=% escrita_membro=% apaga_conta_leva_junto=%', n_aal2, n_aal1, n_estranho, n_anon, escrita, n_depois;
end
$$;
