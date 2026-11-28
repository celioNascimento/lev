-- Teste de acesso (RLS) do histórico de investimentos. Rode em HOMOLOGAÇÃO (SQL Editor).
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membro_aal2=1 membro_aal1=0 estranho_aal2=0 anon_erro(-2)=-2 escrita_membro=negada: ...

do $$
declare
  v_casa uuid; v_user uuid; v_conexao uuid; v_inv uuid;
  n_aal2 int; n_aal1 int; n_estranho int; n_anon int; escrita text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  insert into public.conexoes_bancarias (casa_id, pluggy_item_id, apelido) values (v_casa, 'teste-rls-hist', 'teste') returning id into v_conexao;
  insert into public.investimentos (casa_id, conexao_id, pluggy_id, nome, tipo) values (v_casa, v_conexao, 'i1', 'teste', 'FIXED_INCOME') returning id into v_inv;
  insert into public.historico_investimentos (casa_id, investimento_id, dia, saldo) values (v_casa, v_inv, current_date, 10);

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_aal2 from public.historico_investimentos where investimento_id = v_inv;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.historico_investimentos where investimento_id = v_inv;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.historico_investimentos where investimento_id = v_inv;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.historico_investimentos (casa_id, investimento_id, dia, saldo) values (v_casa, v_inv, current_date + 1, 1);
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.historico_investimentos;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';
  raise exception 'RESULTADO membro_aal2=% membro_aal1=% estranho_aal2=% anon_erro(-2)=% escrita_membro=%', n_aal2, n_aal1, n_estranho, n_anon, escrita;
end
$$;
