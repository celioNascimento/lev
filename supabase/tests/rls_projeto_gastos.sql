-- Teste de acesso (RLS) dos gastos marcados nos projetos. Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membro_aal2=1 membro_aal1=0 estranho_aal2=0 anon_erro(-2)=-2 escrita_membro=negada: ... duas_marcas_na_mesma_compra=negada: ... marca_vazia=negada: ... apagar_projeto_leva_marca=0

do $$
declare
  v_casa uuid; v_user uuid; v_proj uuid; v_tx uuid;
  n_aal2 int; n_aal1 int; n_estranho int; n_anon int; n_apagou int;
  escrita text; duas text; vazia text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  select id into v_tx from public.transacoes_bancarias order by id limit 1;
  insert into public.projetos (casa_id, nome, tipo) values (v_casa, 'teste-rls', 'obra') returning id into v_proj;
  insert into public.projeto_gastos (casa_id, projeto_id, transacao_id) values (v_casa, v_proj, v_tx);

  -- Restrições (como dono do banco).
  begin
    insert into public.projeto_gastos (casa_id, projeto_id, transacao_id) values (v_casa, v_proj, v_tx);
    duas := 'PERMITIDA (ruim)';
  exception when others then duas := 'negada: ' || sqlerrm;
  end;
  begin
    insert into public.projeto_gastos (casa_id, projeto_id) values (v_casa, v_proj);
    vazia := 'PERMITIDA (ruim)';
  exception when others then vazia := 'negada: ' || sqlerrm;
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_aal2 from public.projeto_gastos where projeto_id = v_proj;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.projeto_gastos where projeto_id = v_proj;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.projeto_gastos where projeto_id = v_proj;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.projeto_gastos (casa_id, projeto_id, chave_parcela) values (v_casa, v_proj, 'teste-rls|3|x');
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.projeto_gastos;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';

  delete from public.projetos where id = v_proj;
  select count(*) into n_apagou from public.projeto_gastos where projeto_id = v_proj;
  raise exception 'RESULTADO membro_aal2=% membro_aal1=% estranho_aal2=% anon_erro(-2)=% escrita_membro=% duas_marcas_na_mesma_compra=% marca_vazia=% apagar_projeto_leva_marca=%', n_aal2, n_aal1, n_estranho, n_anon, escrita, duas, vazia, n_apagou;
end
$$;
