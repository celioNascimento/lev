-- Teste de mover investimento entre espaços. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261201234000.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   previa_dias=2 previa_categorias=1 previa_nao_mexeu=ok
--   exec_investimento_no_destino=ok exec_historico_no_destino=2 exec_categoria_no_destino=1 outro_investimento_ficou=ok
--   repetir=negada: LEV: ... destino_inexistente=negada investimento_inexistente=negada navegador=negada reais_intactas=ok

do $$
declare
  v_familia uuid; v_user uuid; v_pessoal uuid; v_conexao uuid;
  v_inv uuid; v_outro uuid;
  v_antes int; v_depois int; previa jsonb; exec jsonb;
  previa_ok text; casa_inv uuid; n_hist int; n_cat int; outro_ok text;
  repetir text; inexistente text; inv_inexistente text; navegador text;
begin
  select c.id into v_familia from public.casas c where c.tipo = 'familia' limit 1;
  select m.user_id into v_user from public.casa_membros m where m.casa_id = v_familia limit 1;
  select c.id into v_pessoal from public.casas c where c.tipo = 'pessoal' and c.dono_id = v_user;
  select count(*) into v_antes from public.investimentos where casa_id = v_familia;

  -- Uma conexão de mentira só para o teste (o investimento precisa de uma).
  insert into public.conexoes_bancarias (casa_id, pluggy_item_id, apelido, status) values (v_familia, 'teste-mover-investimento', 'Teste', 'UPDATED') returning id into v_conexao;
  insert into public.investimentos (casa_id, conexao_id, pluggy_id, nome, tipo, saldo) values (v_familia, v_conexao, 'inv-teste-1', 'CDB teste', 'FIXED_INCOME', 100) returning id into v_inv;
  insert into public.investimentos (casa_id, conexao_id, pluggy_id, nome, tipo, saldo) values (v_familia, v_conexao, 'inv-teste-2', 'Outro teste', 'FIXED_INCOME', 50) returning id into v_outro;
  insert into public.historico_investimentos (casa_id, investimento_id, dia, saldo) values (v_familia, v_inv, '2026-11-30', 99);
  insert into public.historico_investimentos (casa_id, investimento_id, dia, saldo) values (v_familia, v_inv, '2026-12-01', 100);
  insert into public.historico_investimentos (casa_id, investimento_id, dia, saldo) values (v_familia, v_outro, '2026-12-01', 50);
  insert into public.categoria_investimento (casa_id, investimento_id, categoria) values (v_familia, v_inv, 'Reserva teste');

  previa := public.mover_investimento_de_espaco(v_inv, v_pessoal, false);
  select case when (select casa_id from public.investimentos where id = v_inv) = v_familia
               and (select count(*) from public.historico_investimentos where investimento_id = v_inv and casa_id = v_familia) = 2
               and (select count(*) from public.categoria_investimento where investimento_id = v_inv and casa_id = v_familia) = 1
         then 'ok' else 'MEXEU (ruim)' end into previa_ok;

  begin
    perform public.mover_investimento_de_espaco(v_inv, gen_random_uuid(), true);
    inexistente := 'PERMITIDA (ruim)';
  exception when others then inexistente := case when sqlerrm like 'LEV:%' then 'negada' else 'erro estranho: ' || sqlerrm end;
  end;

  begin
    perform public.mover_investimento_de_espaco(gen_random_uuid(), v_pessoal, true);
    inv_inexistente := 'PERMITIDA (ruim)';
  exception when others then inv_inexistente := case when sqlerrm like 'LEV:%' then 'negada' else 'erro estranho: ' || sqlerrm end;
  end;

  exec := public.mover_investimento_de_espaco(v_inv, v_pessoal, true);

  select casa_id into casa_inv from public.investimentos where id = v_inv;
  select count(*) into n_hist from public.historico_investimentos where investimento_id = v_inv and casa_id = v_pessoal;
  select count(*) into n_cat from public.categoria_investimento where investimento_id = v_inv and casa_id = v_pessoal;
  select case when (select casa_id from public.investimentos where id = v_outro) = v_familia
               and (select count(*) from public.historico_investimentos where investimento_id = v_outro and casa_id = v_familia) = 1
         then 'ok' else 'MUDOU (ruim)' end into outro_ok;

  begin
    perform public.mover_investimento_de_espaco(v_inv, v_pessoal, true);
    repetir := 'PERMITIDA (ruim)';
  exception when others then repetir := 'negada: ' || sqlerrm;
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    perform public.mover_investimento_de_espaco(v_inv, v_familia, true);
    navegador := 'PERMITIDA (ruim)';
  exception when others then navegador := 'negada';
  end;
  execute 'reset role';

  -- Na família sobra só o "outro" de teste: um a mais que antes (o movido saiu para o espaço pessoal).
  select count(*) into v_depois from public.investimentos where casa_id = v_familia;

  raise exception 'RESULTADO previa_dias=% previa_categorias=% previa_nao_mexeu=% exec_investimento_no_destino=% exec_historico_no_destino=% exec_categoria_no_destino=% outro_investimento_ficou=% repetir=% destino_inexistente=% investimento_inexistente=% navegador=% reais_intactas=%',
    previa->>'dias_historico', previa->>'categorias', previa_ok,
    case when casa_inv = v_pessoal then 'ok' else 'NAO (ruim)' end, n_hist, n_cat, outro_ok,
    repetir, inexistente, inv_inexistente, navegador,
    case when v_depois = v_antes + 1 then 'ok' else format('antes=%s depois=%s', v_antes, v_depois) end;
end
$$;
