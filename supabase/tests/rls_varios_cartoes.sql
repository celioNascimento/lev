-- Teste de acesso (RLS) e regras de vários cartões. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   config_aal2=1 config_aal1=0 config_estranho=0 anon_erro(-2)=-2 escrita=negada: ...
--   config_repetida=negada dia_invalido=negado coluna_conta_id=ok

do $$
declare
  v_casa uuid; v_user uuid; v_conta uuid; v_tx uuid;
  c2 int; c1 int; ce int; n_anon int; esc text; rep text; inv text; col text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  select id into v_conta from public.contas_bancarias order by id limit 1;
  select id into v_tx from public.transacoes_bancarias order by id limit 1;
  insert into public.config_cartao_conta (casa_id, conta_id, dia_fechamento, dia_vencimento) values (v_casa, v_conta, null, 7);
  begin
    insert into public.config_cartao_conta (casa_id, conta_id, dia_vencimento) values (v_casa, v_conta, 8);
    rep := 'PERMITIDA (ruim)';
  exception when unique_violation then rep := 'negada';
  end;
  begin
    insert into public.config_cartao_conta (casa_id, conta_id, dia_vencimento) values (v_casa, gen_random_uuid(), 32);
    inv := 'PERMITIDO (ruim)';
  exception when check_violation or foreign_key_violation then inv := 'negado';
  end;
  insert into public.ajustes_caixa (casa_id, transacao_id, tipo, mes, conta_id) values (v_casa, v_tx, 'mes_fatura', '2026-12', v_conta);
  col := 'ok';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into c2 from public.config_cartao_conta;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into c1 from public.config_cartao_conta;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into ce from public.config_cartao_conta;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.config_cartao_conta (casa_id, conta_id, dia_vencimento) values (v_casa, v_conta, 9);
    esc := 'PERMITIDA (ruim)';
  exception when others then esc := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.config_cartao_conta;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';
  raise exception 'RESULTADO config_aal2=% config_aal1=% config_estranho=% anon_erro(-2)=% escrita=% config_repetida=% dia_invalido=% coluna_conta_id=%', c2, c1, ce, n_anon, esc, rep, inv, col;
end
$$;
