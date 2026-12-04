-- Teste de acesso (RLS) e regras da tabela veiculos. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261204290000_veiculos.
-- (Supõe que ainda não haja veículos reais; senão, os números esperados somam o que já existe.)
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   adulto_aal2=1 adulto_aal1=0 estranho_aal2=0 filho_aal2=0 tablet=0 anon_erro(-2)=-2 escrita_adulto=negada: ...
--   tipo_invalido=negada ano_invalido=negado placa_curta=negada combustivel_invalido=negado valor_negativo=negado

do $$
declare
  v_casa uuid; v_adulto uuid; v_filho uuid := gen_random_uuid(); v_tablet uuid := gen_random_uuid();
  n_adulto int; n_aal1 int; n_estranho int; n_filho int; n_tablet int; n_anon int;
  escrita text; tipo_inv text; ano_inv text; placa_curta text; comb_inv text; valor_neg text;
begin
  -- Filho e tablet só entram em casa de família: o teste usa um adulto de uma delas.
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;
  insert into auth.users (id, aud, role, email) values (v_filho, 'authenticated', 'authenticated', 'teste-veiculo-filho@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_tablet, 'authenticated', 'authenticated', 'teste-veiculo-tablet@example.invalid');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_casa, v_filho, 'filho');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_casa, v_tablet, 'quadro');

  insert into public.veiculos (casa_id, tipo, apelido, marca, modelo, ano, placa, combustivel, valor_compra, data_compra)
  values (v_casa, 'carro', 'Carro de teste', 'Marca', 'Modelo', 2020, 'ABC1D23', 'flex', 50000.00, '2024-01-10');

  begin
    insert into public.veiculos (casa_id, tipo, apelido) values (v_casa, 'caminhao', 'Ruim');
    tipo_inv := 'PERMITIDA (ruim)';
  exception when check_violation then tipo_inv := 'negada';
  end;
  begin
    insert into public.veiculos (casa_id, tipo, apelido, ano) values (v_casa, 'carro', 'Ruim', 1800);
    ano_inv := 'PERMITIDO (ruim)';
  exception when check_violation then ano_inv := 'negado';
  end;
  begin
    insert into public.veiculos (casa_id, tipo, apelido, placa) values (v_casa, 'carro', 'Ruim', 'AB1');
    placa_curta := 'PERMITIDA (ruim)';
  exception when check_violation then placa_curta := 'negada';
  end;
  begin
    insert into public.veiculos (casa_id, tipo, apelido, combustivel) values (v_casa, 'carro', 'Ruim', 'agua');
    comb_inv := 'PERMITIDO (ruim)';
  exception when check_violation then comb_inv := 'negado';
  end;
  begin
    insert into public.veiculos (casa_id, tipo, apelido, valor_compra) values (v_casa, 'carro', 'Ruim', -1);
    valor_neg := 'PERMITIDO (ruim)';
  exception when check_violation then valor_neg := 'negado';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_adulto from public.veiculos;
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.veiculos;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.veiculos;
  -- Filho e tablet são membros da casa, mas não são adultos: não leem nada.
  perform set_config('request.jwt.claims', json_build_object('sub', v_filho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_filho from public.veiculos;
  perform set_config('request.jwt.claims', json_build_object('sub', v_tablet, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_tablet from public.veiculos;
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.veiculos (casa_id, tipo, apelido) values (v_casa, 'carro', 'Pelo navegador');
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.veiculos;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';

  raise exception 'RESULTADO adulto_aal2=% adulto_aal1=% estranho_aal2=% filho_aal2=% tablet=% anon_erro(-2)=% escrita_adulto=% tipo_invalido=% ano_invalido=% placa_curta=% combustivel_invalido=% valor_negativo=%', n_adulto, n_aal1, n_estranho, n_filho, n_tablet, n_anon, escrita, tipo_inv, ano_inv, placa_curta, comb_inv, valor_neg;
end
$$;
