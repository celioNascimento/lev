-- Teste de acesso (RLS) e regras da tabela conexoes_mcp. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261228130000_conexoes_mcp.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   adulto_aal2=0 anon=0 escrita_authenticated=negada permissao_ruim=negada ativa_repetida=negada nome_vazio=negado
--   religar_depois_de_desligar=ok apagar_usuario_leva_conexao=0

do $$
declare
  v_casa uuid; v_adulto uuid; v_outro uuid := gen_random_uuid(); v_cliente uuid := gen_random_uuid();
  n_adulto int; n_anon int; escrita text; permissao_ruim text; repetida text; nome_vazio text; religar text; n_apagado int;
begin
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;
  insert into auth.users (id, aud, role, email) values (v_outro, 'authenticated', 'authenticated', 'teste-conexao-mcp@example.invalid');

  insert into public.conexoes_mcp (user_id, casa_id, client_id, nome_do_cliente, host_do_retorno) values (v_adulto, v_casa, v_cliente, 'Claude', 'claude.ai');
  insert into public.conexoes_mcp (user_id, casa_id, client_id, nome_do_cliente, host_do_retorno, permissao) values (v_outro, v_casa, v_cliente, 'Claude', 'claude.ai', 'leitura_e_escrita');

  -- Adulto da casa, com segundo fator, não enxerga nada: a tabela não tem política.
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  begin
    select count(*) into n_adulto from public.conexoes_mcp;
  exception when insufficient_privilege then n_adulto := 0;
  end;
  begin
    insert into public.conexoes_mcp (user_id, casa_id, client_id, nome_do_cliente, host_do_retorno) values (v_adulto, v_casa, gen_random_uuid(), 'Escrita', 'claude.ai');
    escrita := 'PERMITIDA (ruim)';
  exception when insufficient_privilege then escrita := 'negada';
  end;
  reset role;

  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  begin
    select count(*) into n_anon from public.conexoes_mcp;
  exception when insufficient_privilege then n_anon := 0;
  end;
  reset role;

  begin
    insert into public.conexoes_mcp (user_id, casa_id, client_id, nome_do_cliente, host_do_retorno, permissao) values (v_adulto, v_casa, gen_random_uuid(), 'X', 'claude.ai', 'tudo');
    permissao_ruim := 'PERMITIDA (ruim)';
  exception when check_violation then permissao_ruim := 'negada';
  end;
  begin
    insert into public.conexoes_mcp (user_id, casa_id, client_id, nome_do_cliente, host_do_retorno) values (v_adulto, v_casa, v_cliente, 'Outra', 'claude.ai');
    repetida := 'PERMITIDA (ruim)';
  exception when unique_violation then repetida := 'negada';
  end;
  begin
    insert into public.conexoes_mcp (user_id, casa_id, client_id, nome_do_cliente, host_do_retorno) values (v_adulto, v_casa, gen_random_uuid(), '  ', 'claude.ai');
    nome_vazio := 'PERMITIDO (ruim)';
  exception when check_violation then nome_vazio := 'negado';
  end;

  -- Desligada, o mesmo cliente pode conectar de novo.
  update public.conexoes_mcp set desligada_em = now() where user_id = v_adulto and client_id = v_cliente;
  begin
    insert into public.conexoes_mcp (user_id, casa_id, client_id, nome_do_cliente, host_do_retorno) values (v_adulto, v_casa, v_cliente, 'Claude', 'claude.ai');
    religar := 'ok';
  exception when unique_violation then religar := 'NEGADO (ruim)';
  end;

  delete from auth.users where id = v_outro;
  select count(*) into n_apagado from public.conexoes_mcp where user_id = v_outro;

  raise exception 'RESULTADO adulto_aal2=% anon=% escrita_authenticated=% permissao_ruim=% ativa_repetida=% nome_vazio=% religar_depois_de_desligar=% apagar_usuario_leva_conexao=%',
    n_adulto, n_anon, escrita, permissao_ruim, repetida, nome_vazio, religar, n_apagado;
end $$;
