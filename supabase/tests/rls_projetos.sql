-- Teste de acesso (RLS) e regras das tabelas de Projetos. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration.
-- (Supõe que ainda não haja projetos reais; senão, os números esperados somam o que já existe.)
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membro_aal2=3 membro_aal1=0 estranho_aal2=0 anon_erro(-2)=-2 escrita_membro=negada: ...
--   tipo_invalido=negada previsto_repetido=negada mes_invalido=negada valor_zero=negada apagar_projeto_leva_itens=0

do $$
declare
  v_casa uuid; v_user uuid; v_proj uuid; v_item uuid;
  n_aal2 int; n_aal1 int; n_estranho int; n_anon int; n_itens int;
  escrita text; tipo_inv text; prev_rep text; mes_inv text; valor_zero text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  insert into public.projetos (casa_id, nome, tipo) values (v_casa, 'Teste RLS', 'obra') returning id into v_proj;
  insert into public.projeto_itens (casa_id, projeto_id, nome) values (v_casa, v_proj, 'Pintura') returning id into v_item;
  insert into public.projeto_previsto (casa_id, item_id, mes, valor) values (v_casa, v_item, '2026-12', 1500.00);

  begin
    insert into public.projetos (casa_id, nome, tipo) values (v_casa, 'Ruim', 'outro');
    tipo_inv := 'PERMITIDA (ruim)';
  exception when check_violation then tipo_inv := 'negada';
  end;
  begin
    insert into public.projeto_previsto (casa_id, item_id, mes, valor) values (v_casa, v_item, '2026-12', 10);
    prev_rep := 'PERMITIDA (ruim)';
  exception when unique_violation then prev_rep := 'negada';
  end;
  begin
    insert into public.projeto_previsto (casa_id, item_id, mes, valor) values (v_casa, v_item, '2026-13', 10);
    mes_inv := 'PERMITIDA (ruim)';
  exception when check_violation then mes_inv := 'negada';
  end;
  begin
    insert into public.projeto_previsto (casa_id, item_id, mes, valor) values (v_casa, v_item, '2027-01', 0);
    valor_zero := 'PERMITIDA (ruim)';
  exception when check_violation then valor_zero := 'negada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  -- projetos + itens + previsto: um de cada, então 3 no total
  select (select count(*) from public.projetos) + (select count(*) from public.projeto_itens) + (select count(*) from public.projeto_previsto) into n_aal2;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select (select count(*) from public.projetos) + (select count(*) from public.projeto_itens) + (select count(*) from public.projeto_previsto) into n_aal1;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select (select count(*) from public.projetos) + (select count(*) from public.projeto_itens) + (select count(*) from public.projeto_previsto) into n_estranho;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.projetos (casa_id, nome, tipo) values (v_casa, 'Pelo navegador', 'obra');
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.projetos;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';

  delete from public.projetos where id = v_proj;
  select count(*) into n_itens from public.projeto_itens where projeto_id = v_proj;

  raise exception 'RESULTADO membro_aal2=% membro_aal1=% estranho_aal2=% anon_erro(-2)=% escrita_membro=% tipo_invalido=% previsto_repetido=% mes_invalido=% valor_zero=% apagar_projeto_leva_itens=%', n_aal2, n_aal1, n_estranho, n_anon, escrita, tipo_inv, prev_rep, mes_inv, valor_zero, n_itens;
end
$$;
