-- Teste de acesso (RLS) e regras dos ajustes do caixa. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membro_aal2=2 membro_aal1=0 estranho_aal2=0 anon_erro(-2)=-2 escrita_membro=negada: ...
--   renda_repetida=negada fatura_sem_mes=negada renda_com_mes=negada mes_invalido=negada

do $$
declare
  v_casa uuid; v_user uuid; v_tx uuid;
  n_aal2 int; n_aal1 int; n_estranho int; n_anon int;
  escrita text; renda_rep text; sem_mes text; renda_mes text; mes_inv text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  select id into v_tx from public.transacoes_bancarias order by id limit 1;
  insert into public.ajustes_caixa (casa_id, transacao_id, tipo) values (v_casa, v_tx, 'renda');
  insert into public.ajustes_caixa (casa_id, transacao_id, tipo, mes) values (v_casa, v_tx, 'mes_fatura', '2026-11');

  begin
    insert into public.ajustes_caixa (casa_id, transacao_id, tipo) values (v_casa, v_tx, 'renda');
    renda_rep := 'PERMITIDA (ruim)';
  exception when unique_violation then renda_rep := 'negada';
  end;
  begin
    insert into public.ajustes_caixa (casa_id, transacao_id, tipo) values (v_casa, v_tx, 'mes_fatura');
    sem_mes := 'PERMITIDA (ruim)';
  exception when check_violation then sem_mes := 'negada';
  end;
  begin
    insert into public.ajustes_caixa (casa_id, transacao_id, tipo, mes) values (v_casa, v_tx, 'renda', '2026-11');
    renda_mes := 'PERMITIDA (ruim)';
  exception when check_violation then renda_mes := 'negada';
  end;
  begin
    insert into public.ajustes_caixa (casa_id, transacao_id, tipo, mes) values (v_casa, v_tx, 'mes_fatura', '2026-13');
    mes_inv := 'PERMITIDA (ruim)';
  exception when check_violation then mes_inv := 'negada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_aal2 from public.ajustes_caixa;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.ajustes_caixa;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.ajustes_caixa;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.ajustes_caixa (casa_id, transacao_id, tipo) values (v_casa, v_tx, 'renda');
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.ajustes_caixa;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';
  raise exception 'RESULTADO membro_aal2=% membro_aal1=% estranho_aal2=% anon_erro(-2)=% escrita_membro=% renda_repetida=% fatura_sem_mes=% renda_com_mes=% mes_invalido=%', n_aal2, n_aal1, n_estranho, n_anon, escrita, renda_rep, sem_mes, renda_mes, mes_inv;
end
$$;
