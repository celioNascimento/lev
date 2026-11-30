-- Teste de acesso (RLS) e regras da importação de extratos. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membro_aal2=1 membro_aal1=0 estranho_aal2=0 anon_erro(-2)=-2 escrita_membro=negada: ...
--   id_repetido=negada par_mais_menos=ok importada_sem_lote=negada importada_com_pluggy=negada apagar_lote_leva_linhas=0

do $$
declare
  v_casa uuid; v_user uuid; v_conta uuid; v_lote uuid;
  n_aal2 int; n_aal1 int; n_estranho int; n_anon int;
  escrita text; id_rep text := 'ok'; par text := 'ok'; sem_lote text; com_pluggy text; restantes int;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  select id into v_conta from public.contas_bancarias where casa_id = v_casa order by id limit 1;
  insert into public.importacoes (casa_id, conta_id, arquivo, quantidade) values (v_casa, v_conta, 'teste.csv', 2) returning id into v_lote;

  insert into public.transacoes_bancarias (casa_id, conta_id, descricao, valor, tipo, data, importada, id_externo, lote_id)
  values (v_casa, v_conta, 'teste +', 10, 'CREDIT', now(), true, 'abc', v_lote);
  -- o mesmo identificador com o sinal oposto (par entrada/saída do banco) é permitido
  begin
    insert into public.transacoes_bancarias (casa_id, conta_id, descricao, valor, tipo, data, importada, id_externo, lote_id)
    values (v_casa, v_conta, 'teste -', -10, 'DEBIT', now(), true, 'abc', v_lote);
  exception when others then par := 'PROIBIDO (ruim)';
  end;
  begin
    insert into public.transacoes_bancarias (casa_id, conta_id, descricao, valor, tipo, data, importada, id_externo, lote_id)
    values (v_casa, v_conta, 'teste repetido', 10, 'CREDIT', now(), true, 'abc', v_lote);
    id_rep := 'PERMITIDA (ruim)';
  exception when unique_violation then id_rep := 'negada';
  end;
  begin
    insert into public.transacoes_bancarias (casa_id, conta_id, descricao, valor, tipo, data, importada)
    values (v_casa, v_conta, 'sem lote', 1, 'DEBIT', now(), true);
    sem_lote := 'PERMITIDA (ruim)';
  exception when check_violation then sem_lote := 'negada';
  end;
  begin
    insert into public.transacoes_bancarias (casa_id, conta_id, pluggy_id, descricao, valor, tipo, data, importada, lote_id)
    values (v_casa, v_conta, 'p1', 'com pluggy', 1, 'DEBIT', now(), true, v_lote);
    com_pluggy := 'PERMITIDA (ruim)';
  exception when check_violation then com_pluggy := 'negada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_aal2 from public.importacoes where id = v_lote;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.importacoes where id = v_lote;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.importacoes where id = v_lote;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.importacoes (casa_id, conta_id, arquivo, quantidade) values (v_casa, v_conta, 'x', 0);
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.importacoes;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';

  -- desfazer o lote leva só as linhas dele
  delete from public.importacoes where id = v_lote;
  select count(*) into restantes from public.transacoes_bancarias where lote_id = v_lote;

  raise exception 'RESULTADO membro_aal2=% membro_aal1=% estranho_aal2=% anon_erro(-2)=% escrita_membro=% id_repetido=% par_mais_menos=% importada_sem_lote=% importada_com_pluggy=% apagar_lote_leva_linhas=%', n_aal2, n_aal1, n_estranho, n_anon, escrita, id_rep, par, sem_lote, com_pluggy, restantes;
end
