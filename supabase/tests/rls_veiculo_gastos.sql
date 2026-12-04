-- Teste de acesso (RLS) e regras da tabela veiculo_gastos (+ veiculo_abastecimentos.gasto_id).
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration veiculo_gastos.
-- (Supõe que ainda não haja gastos de veículo reais; usa duas movimentações que já existam na casa de teste, só para ligar a marca — nada é alterado nelas.)
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   gastos_adulto_aal2=2 gastos_adulto_aal1=0 gastos_estranho=0 gastos_filho=0 gastos_tablet=0
--   anon_erro(-2)=-2 escrita_adulto=negada: ...
--   tipo_invalido=negado marca_vazia=negada marca_dupla=negada mesma_compra_duas_vezes=negada gasto_duas_vezes_no_abastecimento=negado
--   tirar_marca_solta_abastecimento=nulo apagar_veiculo_leva_marcas=0

do $$
declare
  v_casa uuid; v_adulto uuid; v_filho uuid := gen_random_uuid(); v_tablet uuid := gen_random_uuid(); v_veiculo uuid; v_tx1 uuid; v_tx2 uuid; v_gasto uuid; v_ab uuid;
  g_adulto int; g_aal1 int; g_estranho int; g_filho int; g_tablet int; n_anon int;
  escrita text; tipo_inv text; vazia text; dupla text; repetida text; gasto_rep text; solto text; sobrou int;
begin
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;
  select id into v_tx1 from public.transacoes_bancarias where casa_id = v_casa order by id limit 1;
  select id into v_tx2 from public.transacoes_bancarias where casa_id = v_casa and id <> v_tx1 order by id limit 1;
  insert into auth.users (id, aud, role, email) values (v_filho, 'authenticated', 'authenticated', 'teste-gastos-filho@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_tablet, 'authenticated', 'authenticated', 'teste-gastos-tablet@example.invalid');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_casa, v_filho, 'filho');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_casa, v_tablet, 'quadro');

  insert into public.veiculos (casa_id, tipo, apelido) values (v_casa, 'carro', 'Carro de teste') returning id into v_veiculo;
  insert into public.veiculo_gastos (casa_id, veiculo_id, transacao_id, tipo) values (v_casa, v_veiculo, v_tx1, 'combustivel') returning id into v_gasto;
  insert into public.veiculo_gastos (casa_id, veiculo_id, chave_parcela, tipo, fora_da_media) values (v_casa, v_veiculo, 'oficina|5|conta-teste', 'manutencao', true);
  insert into public.veiculo_abastecimentos (veiculo_id, casa_id, data, quantidade, km, gasto_id) values (v_veiculo, v_casa, '2026-11-10', 38.50, 45400, v_gasto) returning id into v_ab;

  begin
    insert into public.veiculo_gastos (casa_id, veiculo_id, transacao_id, tipo) values (v_casa, v_veiculo, v_tx2, 'foguete');
    tipo_inv := 'PERMITIDO (ruim)';
  exception when check_violation then tipo_inv := 'negado';
  end;
  begin
    insert into public.veiculo_gastos (casa_id, veiculo_id, tipo) values (v_casa, v_veiculo, 'outros');
    vazia := 'PERMITIDA (ruim)';
  exception when check_violation then vazia := 'negada';
  end;
  begin
    insert into public.veiculo_gastos (casa_id, veiculo_id, transacao_id, chave_parcela, tipo) values (v_casa, v_veiculo, v_tx2, 'loja|3|conta-teste', 'outros');
    dupla := 'PERMITIDA (ruim)';
  exception when check_violation then dupla := 'negada';
  end;
  begin
    insert into public.veiculo_gastos (casa_id, veiculo_id, transacao_id, tipo) values (v_casa, v_veiculo, v_tx1, 'outros');
    repetida := 'PERMITIDA (ruim)';
  exception when unique_violation then repetida := 'negada';
  end;
  begin
    insert into public.veiculo_abastecimentos (veiculo_id, casa_id, data, quantidade, km, gasto_id) values (v_veiculo, v_casa, '2026-11-20', 30, 45900, v_gasto);
    gasto_rep := 'PERMITIDO (ruim)';
  exception when unique_violation then gasto_rep := 'negado';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into g_adulto from public.veiculo_gastos;
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into g_aal1 from public.veiculo_gastos;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into g_estranho from public.veiculo_gastos;
  perform set_config('request.jwt.claims', json_build_object('sub', v_filho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into g_filho from public.veiculo_gastos;
  perform set_config('request.jwt.claims', json_build_object('sub', v_tablet, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into g_tablet from public.veiculo_gastos;
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.veiculo_gastos (casa_id, veiculo_id, transacao_id, tipo) values (v_casa, v_veiculo, v_tx2, 'outros');
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.veiculo_gastos;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';

  -- Tirar a marca solta o abastecimento (gasto_id volta a nulo), sem apagá-lo.
  delete from public.veiculo_gastos where id = v_gasto;
  select case when gasto_id is null then 'nulo' else 'AINDA LIGADO (ruim)' end into solto from public.veiculo_abastecimentos where id = v_ab;

  -- Apagar o veículo leva as marcas dele (cascata).
  delete from public.veiculos where id = v_veiculo;
  select count(*) into sobrou from public.veiculo_gastos where veiculo_id = v_veiculo;

  raise exception 'RESULTADO gastos_adulto_aal2=% gastos_adulto_aal1=% gastos_estranho=% gastos_filho=% gastos_tablet=% anon_erro(-2)=% escrita_adulto=% tipo_invalido=% marca_vazia=% marca_dupla=% mesma_compra_duas_vezes=% gasto_duas_vezes_no_abastecimento=% tirar_marca_solta_abastecimento=% apagar_veiculo_leva_marcas=%', g_adulto, g_aal1, g_estranho, g_filho, g_tablet, n_anon, escrita, tipo_inv, vazia, dupla, repetida, gasto_rep, solto, sobrou;
end
$$;
