-- Teste de acesso (RLS) das sugestões recusadas. Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membro_aal2=1 membro_aal1=0 estranho_aal2=0 anon_erro(-2)=-2 escrita_membro=negada: ...

do $$
declare
  v_casa uuid; v_user uuid; v_conta uuid;
  n_aal2 int; n_aal1 int; n_estranho int; n_anon int; escrita text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  insert into public.contas_a_pagar (casa_id, nome, grupo, recorrencia, dia, valor_estimado, inicio)
    values (v_casa, 'teste-rls', 'Moradia', 'mensal', 10, 100, '2026-12') returning id into v_conta;
  insert into public.sugestoes_recusadas (casa_id, conta_id, competencia, transacao_id)
    values (v_casa, v_conta, '2026-12', gen_random_uuid());

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_aal2 from public.sugestoes_recusadas where conta_id = v_conta;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.sugestoes_recusadas where conta_id = v_conta;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.sugestoes_recusadas where conta_id = v_conta;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.sugestoes_recusadas (casa_id, conta_id, competencia, transacao_id) values (v_casa, v_conta, '2026-11', gen_random_uuid());
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.sugestoes_recusadas;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';
  raise exception 'RESULTADO membro_aal2=% membro_aal1=% estranho_aal2=% anon_erro(-2)=% escrita_membro=%', n_aal2, n_aal1, n_estranho, n_anon, escrita;
end
$$;
