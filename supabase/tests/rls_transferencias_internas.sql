-- Teste de acesso (RLS) e regras das transferências internas. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membro_aal2=2 membro_aal1=0 estranho_aal2=0 anon_erro(-2)=-2 escrita_membro=negada: ...
--   marca_repetida=negada pessoa_repetida=negada marca_sem_alvo=negada

do $$
declare
  v_casa uuid; v_user uuid; v_tx uuid;
  n_aal2 int; n_aal1 int; n_estranho int; n_anon int;
  escrita text; marca_rep text; pessoa_rep text; sem_alvo text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  select id into v_tx from public.transacoes_bancarias order by id limit 1;
  insert into public.transferencias_internas (casa_id, transacao_id) values (v_casa, v_tx);
  insert into public.transferencias_internas (casa_id, trecho) values (v_casa, 'teste rls');

  begin
    insert into public.transferencias_internas (casa_id, transacao_id) values (v_casa, v_tx);
    marca_rep := 'PERMITIDA (ruim)';
  exception when unique_violation then marca_rep := 'negada';
  end;
  begin
    insert into public.transferencias_internas (casa_id, trecho) values (v_casa, 'teste rls');
    pessoa_rep := 'PERMITIDA (ruim)';
  exception when unique_violation then pessoa_rep := 'negada';
  end;
  begin
    insert into public.transferencias_internas (casa_id) values (v_casa);
    sem_alvo := 'PERMITIDA (ruim)';
  exception when check_violation then sem_alvo := 'negada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_aal2 from public.transferencias_internas;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.transferencias_internas;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.transferencias_internas;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.transferencias_internas (casa_id, trecho) values (v_casa, 'teste rls 2');
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.transferencias_internas;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';
  raise exception 'RESULTADO membro_aal2=% membro_aal1=% estranho_aal2=% anon_erro(-2)=% escrita_membro=% marca_repetida=% pessoa_repetida=% marca_sem_alvo=%', n_aal2, n_aal1, n_estranho, n_anon, escrita, marca_rep, pessoa_rep, sem_alvo;
end
$$;
