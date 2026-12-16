-- Teste do filho dormente e da ficha da criança. Rode em HOMOLOGAÇÃO, DEPOIS de a migration 20261216200000_filho_dormente_ficha ser aplicada.
-- Cria uma família falsa com dois adultos, um filho dormente e um filho com acesso. Termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   dormente=t dormente_adulto=f dormente_so_filho=negado limite_8=negado casa_inexistente=negado
--   dar_acesso=f dar_acesso_de_novo=negado registros=2
--   adulto_ve_ficha=1 adulto_de_outra_casa_ve=0 filho_ve_a_propria=1 filho_ve_do_irmao=0 anon=0 sensivel_authenticated=negado
--   escrita_authenticated=negada turno_ruim=negado apelido_vazio=negado sensivel_versao_zero=negada ficha_de_quem_nao_e_membro=negada
--   apagar_membro_leva_ficha=0/0

do $$
declare
  v_casa uuid; v_outra uuid;
  v_a1 uuid := gen_random_uuid(); v_a2 uuid := gen_random_uuid(); v_estranho uuid := gen_random_uuid();
  v_d uuid := gen_random_uuid(); v_f uuid := gen_random_uuid();
  dormente boolean; dormente_adulto boolean; so_filho text; limite text; fantasma text; dar boolean; dar2 text; regs int;
  ve int; estranho_ve int; filho_ve int; irmao_ve int; n_anon int; sens text; escrita text; turno_ruim text; apelido_vazio text; versao_zero text; nao_membro text;
  sobrou_a int; sobrou_b int; i int; v_x uuid;
begin
  insert into auth.users (id, aud, role, email) values
    (v_a1, 'authenticated', 'authenticated', 'dorm-a1@example.invalid'), (v_a2, 'authenticated', 'authenticated', 'dorm-a2@example.invalid'),
    (v_estranho, 'authenticated', 'authenticated', 'dorm-est@example.invalid'),
    (v_d, 'authenticated', 'authenticated', 'miguel.test@familia.lev.invalid'), (v_f, 'authenticated', 'authenticated', 'davi.test@familia.lev.invalid');
  insert into public.casas (nome, tipo) values ('Família teste dormente', 'familia') returning id into v_casa;
  insert into public.casas (nome, tipo) values ('Outra família teste', 'familia') returning id into v_outra;
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (v_casa, v_a1, 'adulto', true), (v_casa, v_a2, 'adulto', false), (v_outra, v_estranho, 'adulto', true);

  perform public.filho_cadastrar_dormente(v_casa, v_a1, v_d, 'Miguel');
  perform public.filho_cadastrar(v_casa, v_a1, v_f, 'Davi');
  select m.dormente into dormente from public.casa_membros m where m.casa_id = v_casa and m.user_id = v_d;
  select m.dormente into dormente_adulto from public.casa_membros m where m.casa_id = v_casa and m.user_id = v_a1;

  begin
    update public.casa_membros set dormente = true where casa_id = v_casa and user_id = v_a2;
    so_filho := 'PERMITIDO (ruim)';
  exception when check_violation then so_filho := 'negado';
  end;

  -- Limite de 8 filhos conta os dormentes (já há 2; entram mais 6 e o 9º é recusado).
  for i in 1..6 loop
    v_x := gen_random_uuid();
    insert into auth.users (id, aud, role, email) values (v_x, 'authenticated', 'authenticated', 'fil' || i || '.test@familia.lev.invalid');
    perform public.filho_cadastrar_dormente(v_casa, v_a1, v_x, 'F' || i);
  end loop;
  begin
    v_x := gen_random_uuid();
    insert into auth.users (id, aud, role, email) values (v_x, 'authenticated', 'authenticated', 'fil9.test@familia.lev.invalid');
    perform public.filho_cadastrar_dormente(v_casa, v_a1, v_x, 'F9');
    limite := 'PERMITIDO (ruim)';
  exception when sqlstate '23514' then limite := 'negado';
  end;
  begin
    perform public.filho_cadastrar_dormente(gen_random_uuid(), v_a1, gen_random_uuid(), 'X');
    fantasma := 'PERMITIDO (ruim)';
  exception when sqlstate 'P0002' then fantasma := 'negado';
  end;

  -- Fichas: uma aberta e uma sensível (texto qualquer, só para testar o acesso) para cada filho.
  insert into public.filho_fichas (user_id, casa_id, apelido, nascimento, escola, turno) values (v_d, v_casa, 'Mig', '2019-05-10', 'Escola X', 'tarde'), (v_f, v_casa, 'Dav', '2021-03-02', null, null);
  insert into public.filho_fichas_sensivel (user_id, casa_id, versao_chave, cifrado) values (v_d, v_casa, 1, 'aaaa.bbbb'), (v_f, v_casa, 1, 'cccc.dddd');

  -- Dar acesso: sai do estado dormente uma vez; a segunda é negada.
  perform public.filho_dar_acesso(v_casa, v_a1, v_d);
  select m.dormente into dar from public.casa_membros m where m.casa_id = v_casa and m.user_id = v_d;
  begin
    perform public.filho_dar_acesso(v_casa, v_a1, v_d);
    dar2 := 'PERMITIDO (ruim)';
  exception when sqlstate 'P0002' then dar2 := 'negado';
  end;
  select count(*) into regs from public.casa_registro where casa_id = v_casa and acao in ('cadastrou_filho_dormente', 'deu_acesso_ao_filho') and alvo_id = v_d;

  -- Leitura: adulto da casa vê; adulto de outra casa, não; o filho vê a própria e não a do irmão.
  perform set_config('request.jwt.claims', json_build_object('sub', v_a2, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  select count(*) into ve from public.filho_fichas where user_id = v_d;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_estranho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  select count(*) into estranho_ve from public.filho_fichas;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_d, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  select count(*) into filho_ve from public.filho_fichas where user_id = v_d;
  select count(*) into irmao_ve from public.filho_fichas where user_id = v_f;
  -- A parte sensível não é legível por ninguém pelo app, nem pelo próprio filho nem por adulto.
  begin
    perform 1 from public.filho_fichas_sensivel;
    sens := 'PERMITIDO (ruim)';
  exception when insufficient_privilege then sens := 'negado';
  end;
  -- Escrita direta pelo app: negada.
  begin
    update public.filho_fichas set apelido = 'hack' where user_id = v_d;
    get diagnostics i = row_count;
    escrita := case when i = 0 then 'negada' else 'PERMITIDA (ruim)' end;
  exception when insufficient_privilege then escrita := 'negada';
  end;
  reset role;
  set local role anon;
  begin
    select count(*) into n_anon from public.filho_fichas;
  exception when insufficient_privilege then n_anon := 0;
  end;
  reset role;

  -- Regras de formato.
  begin
    insert into public.filho_fichas (user_id, casa_id, turno) values (v_a1, v_casa, 'madrugada');
    turno_ruim := 'PERMITIDO (ruim)';
  exception when check_violation or foreign_key_violation then turno_ruim := 'negado';
  end;
  begin
    update public.filho_fichas set apelido = '' where user_id = v_f;
    apelido_vazio := 'PERMITIDO (ruim)';
  exception when check_violation then apelido_vazio := 'negado';
  end;
  begin
    update public.filho_fichas_sensivel set versao_chave = 0 where user_id = v_f;
    versao_zero := 'PERMITIDA (ruim)';
  exception when check_violation then versao_zero := 'negada';
  end;
  -- Ficha só de quem é membro da casa.
  begin
    insert into public.filho_fichas (user_id, casa_id) values (v_estranho, v_casa);
    nao_membro := 'PERMITIDA (ruim)';
  exception when foreign_key_violation then nao_membro := 'negada';
  end;

  -- Tirar o filho da casa leva a ficha junto (aberta e sensível).
  delete from public.casa_membros where casa_id = v_casa and user_id = v_f;
  select count(*) into sobrou_a from public.filho_fichas where user_id = v_f;
  select count(*) into sobrou_b from public.filho_fichas_sensivel where user_id = v_f;

  raise exception 'RESULTADO dormente=% dormente_adulto=% dormente_so_filho=% limite_8=% casa_inexistente=% dar_acesso=% dar_acesso_de_novo=% registros=% adulto_ve_ficha=% adulto_de_outra_casa_ve=% filho_ve_a_propria=% filho_ve_do_irmao=% anon=% sensivel_authenticated=% escrita_authenticated=% turno_ruim=% apelido_vazio=% sensivel_versao_zero=% ficha_de_quem_nao_e_membro=% apagar_membro_leva_ficha=%/%',
    dormente, dormente_adulto, so_filho, limite, fantasma, dar, dar2, regs, ve, estranho_ve, filho_ve, irmao_ve, n_anon, sens, escrita, turno_ruim, apelido_vazio, versao_zero, nao_membro, sobrou_a, sobrou_b;
end $$;
