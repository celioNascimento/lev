-- Teste de acesso (RLS) e regras da fatura exata. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   faturas_aal2=1 faturas_aal1=0 faturas_estranho=0 compras_aal2=1 compras_aal1=0 compras_estranho=0
--   anon_erro(-2)=-2 escrita_faturas=negada: ... escrita_compras=negada: ...
--   fatura_repetida=negada total_negativo=negado mes_invalido=negado compra_repetida=negada

do $$
declare
  v_casa uuid; v_user uuid; v_conta uuid; v_tx uuid;
  f2 int; f1 int; fe int; c2 int; c1 int; ce int; n_anon int;
  esc_f text; esc_c text; fat_rep text; tot_neg text; mes_inv text; cmp_rep text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  select id into v_conta from public.contas_bancarias order by id limit 1;
  select id into v_tx from public.transacoes_bancarias order by id limit 1;
  insert into public.faturas_mes (casa_id, conta_id, mes, total_app, vencimento) values (v_casa, v_conta, '2026-12', 3402.86, '2026-12-07');
  insert into public.compras_fatura (casa_id, transacao_id, mes) values (v_casa, v_tx, '2026-12');

  begin
    insert into public.faturas_mes (casa_id, conta_id, mes, total_app) values (v_casa, v_conta, '2026-12', 1);
    fat_rep := 'PERMITIDA (ruim)';
  exception when unique_violation then fat_rep := 'negada';
  end;
  begin
    insert into public.faturas_mes (casa_id, conta_id, mes, total_app) values (v_casa, v_conta, '2027-01', -1);
    tot_neg := 'PERMITIDO (ruim)';
  exception when check_violation then tot_neg := 'negado';
  end;
  begin
    insert into public.faturas_mes (casa_id, conta_id, mes, total_app) values (v_casa, v_conta, '2027-13', 1);
    mes_inv := 'PERMITIDO (ruim)';
  exception when check_violation then mes_inv := 'negado';
  end;
  begin
    insert into public.compras_fatura (casa_id, transacao_id, mes) values (v_casa, v_tx, '2027-01');
    cmp_rep := 'PERMITIDA (ruim)';
  exception when unique_violation then cmp_rep := 'negada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into f2 from public.faturas_mes;
  select count(*) into c2 from public.compras_fatura;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into f1 from public.faturas_mes;
  select count(*) into c1 from public.compras_fatura;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into fe from public.faturas_mes;
  select count(*) into ce from public.compras_fatura;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.faturas_mes (casa_id, conta_id, mes, total_app) values (v_casa, v_conta, '2027-02', 1);
    esc_f := 'PERMITIDA (ruim)';
  exception when others then esc_f := 'negada: ' || sqlerrm;
  end;
  begin
    insert into public.compras_fatura (casa_id, transacao_id, mes) values (v_casa, v_tx, '2027-02');
    esc_c := 'PERMITIDA (ruim)';
  exception when others then esc_c := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.faturas_mes;
    perform 1 from public.compras_fatura;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';
  raise exception 'RESULTADO faturas_aal2=% faturas_aal1=% faturas_estranho=% compras_aal2=% compras_aal1=% compras_estranho=% anon_erro(-2)=% escrita_faturas=% escrita_compras=% fatura_repetida=% total_negativo=% mes_invalido=% compra_repetida=%', f2, f1, fe, c2, c1, ce, n_anon, esc_f, esc_c, fat_rep, tot_neg, mes_inv, cmp_rep;
end
$$;
