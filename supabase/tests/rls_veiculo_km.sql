-- Teste de acesso (RLS) e regras das tabelas veiculo_leituras e veiculo_abastecimentos.
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261204181119_veiculo_km_abastecimento.
-- (Supõe que ainda não haja leituras nem abastecimentos reais; senão, os números esperados somam o que já existe.)
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   leit_adulto_aal2=1 leit_adulto_aal1=0 leit_estranho=0 leit_filho=0 leit_tablet=0
--   abas_adulto_aal2=1 abas_adulto_aal1=0 abas_estranho=0 abas_filho=0 abas_tablet=0
--   anon_erro(-2)=-2 escrita_adulto=negada: ...
--   km_negativo=negado quantidade_zero=negada quantidade_alta=negada data_antiga=negada
--   apagar_veiculo_leva_registros=0

do $$
declare
  v_casa uuid; v_adulto uuid; v_filho uuid := gen_random_uuid(); v_tablet uuid := gen_random_uuid(); v_veiculo uuid;
  l_adulto int; l_aal1 int; l_estranho int; l_filho int; l_tablet int;
  a_adulto int; a_aal1 int; a_estranho int; a_filho int; a_tablet int;
  n_anon int; escrita text; km_neg text; qtd_zero text; qtd_alta text; data_antiga text; sobrou int;
begin
  -- Filho e tablet só entram em casa de família: o teste usa um adulto de uma delas.
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;
  insert into auth.users (id, aud, role, email) values (v_filho, 'authenticated', 'authenticated', 'teste-km-filho@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_tablet, 'authenticated', 'authenticated', 'teste-km-tablet@example.invalid');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_casa, v_filho, 'filho');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_casa, v_tablet, 'quadro');

  insert into public.veiculos (casa_id, tipo, apelido) values (v_casa, 'carro', 'Carro de teste') returning id into v_veiculo;
  insert into public.veiculo_leituras (veiculo_id, casa_id, data, km) values (v_veiculo, v_casa, '2026-11-01', 45000);
  insert into public.veiculo_abastecimentos (veiculo_id, casa_id, data, quantidade, km, tanque_cheio) values (v_veiculo, v_casa, '2026-11-10', 38.50, 45400, true);

  begin
    insert into public.veiculo_leituras (veiculo_id, casa_id, data, km) values (v_veiculo, v_casa, '2026-11-02', -1);
    km_neg := 'PERMITIDO (ruim)';
  exception when check_violation then km_neg := 'negado';
  end;
  begin
    insert into public.veiculo_abastecimentos (veiculo_id, casa_id, data, quantidade, km) values (v_veiculo, v_casa, '2026-11-11', 0, 45500);
    qtd_zero := 'PERMITIDA (ruim)';
  exception when check_violation then qtd_zero := 'negada';
  end;
  begin
    insert into public.veiculo_abastecimentos (veiculo_id, casa_id, data, quantidade, km) values (v_veiculo, v_casa, '2026-11-11', 5000, 45500);
    qtd_alta := 'PERMITIDA (ruim)';
  exception when check_violation then qtd_alta := 'negada';
  end;
  begin
    insert into public.veiculo_leituras (veiculo_id, casa_id, data, km) values (v_veiculo, v_casa, '1900-01-01', 10);
    data_antiga := 'PERMITIDA (ruim)';
  exception when check_violation then data_antiga := 'negada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into l_adulto from public.veiculo_leituras;
  select count(*) into a_adulto from public.veiculo_abastecimentos;
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into l_aal1 from public.veiculo_leituras;
  select count(*) into a_aal1 from public.veiculo_abastecimentos;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into l_estranho from public.veiculo_leituras;
  select count(*) into a_estranho from public.veiculo_abastecimentos;
  -- Filho e tablet são membros da casa, mas não são adultos: não leem nada.
  perform set_config('request.jwt.claims', json_build_object('sub', v_filho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into l_filho from public.veiculo_leituras;
  select count(*) into a_filho from public.veiculo_abastecimentos;
  perform set_config('request.jwt.claims', json_build_object('sub', v_tablet, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into l_tablet from public.veiculo_leituras;
  select count(*) into a_tablet from public.veiculo_abastecimentos;
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.veiculo_leituras (veiculo_id, casa_id, data, km) values (v_veiculo, v_casa, '2026-11-20', 46000);
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.veiculo_leituras;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';

  -- Apagar o veículo leva só os registros dele (cascata).
  delete from public.veiculos where id = v_veiculo;
  select (select count(*) from public.veiculo_leituras where veiculo_id = v_veiculo) + (select count(*) from public.veiculo_abastecimentos where veiculo_id = v_veiculo) into sobrou;

  raise exception 'RESULTADO leit_adulto_aal2=% leit_adulto_aal1=% leit_estranho=% leit_filho=% leit_tablet=% abas_adulto_aal2=% abas_adulto_aal1=% abas_estranho=% abas_filho=% abas_tablet=% anon_erro(-2)=% escrita_adulto=% km_negativo=% quantidade_zero=% quantidade_alta=% data_antiga=% apagar_veiculo_leva_registros=%', l_adulto, l_aal1, l_estranho, l_filho, l_tablet, a_adulto, a_aal1, a_estranho, a_filho, a_tablet, n_anon, escrita, km_neg, qtd_zero, qtd_alta, data_antiga, sobrou;
end
$$;
