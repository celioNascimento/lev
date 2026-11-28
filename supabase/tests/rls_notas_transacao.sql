-- Teste de acesso (RLS) das observações das compras. Rode em HOMOLOGAÇÃO (SQL Editor).
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membro_aal2=1 membro_aal1=0 estranho_aal2=0 anon_erro(-2)=-2 escrita_membro=negada: ...

do $$
declare
  v_casa uuid; v_user uuid; v_tx uuid; v_tx2 uuid;
  n_aal2 int; n_aal1 int; n_estranho int; n_anon int; escrita text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  select id into v_tx from public.transacoes_bancarias order by id limit 1;
  select id into v_tx2 from public.transacoes_bancarias order by id desc limit 1;
  insert into public.notas_transacao (transacao_id, casa_id, nota) values (v_tx, v_casa, 'teste-rls');

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_aal2 from public.notas_transacao where nota = 'teste-rls';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.notas_transacao where nota = 'teste-rls';
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.notas_transacao where nota = 'teste-rls';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.notas_transacao (transacao_id, casa_id, nota) values (v_tx2, v_casa, 'teste-rls-2');
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.notas_transacao;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';
  raise exception 'RESULTADO membro_aal2=% membro_aal1=% estranho_aal2=% anon_erro(-2)=% escrita_membro=%', n_aal2, n_aal1, n_estranho, n_anon, escrita;
end
$$;
