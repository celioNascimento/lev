-- Teste de acesso (RLS) e da contagem do mcp_contador. Rode em HOMOLOGAÇÃO (SQL Editor), depois das migrations
-- 20261228130000_conexoes_mcp e 20261228140000_mcp_contador. Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   primeira=1 segunda=2 ler_authenticated=0 contar_authenticated=negado ler_anon=0

do $$
declare
  v_casa uuid; v_adulto uuid; v_conexao uuid;
  primeira int; segunda int; n_auth int; contar_auth text; n_anon int;
begin
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;
  insert into public.conexoes_mcp (user_id, casa_id, client_id, nome_do_cliente, host_do_retorno) values (v_adulto, v_casa, gen_random_uuid(), 'Teste', 'claude.ai') returning id into v_conexao;

  primeira := public.mcp_contar_chamada(v_conexao);
  segunda := public.mcp_contar_chamada(v_conexao);

  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  begin
    select count(*) into n_auth from public.mcp_contador;
  exception when insufficient_privilege then n_auth := 0;
  end;
  begin
    perform public.mcp_contar_chamada(v_conexao);
    contar_auth := 'PERMITIDO (ruim)';
  exception when insufficient_privilege then contar_auth := 'negado';
  end;
  reset role;

  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  begin
    select count(*) into n_anon from public.mcp_contador;
  exception when insufficient_privilege then n_anon := 0;
  end;
  reset role;

  raise exception 'RESULTADO primeira=% segunda=% ler_authenticated=% contar_authenticated=% ler_anon=%', primeira, segunda, n_auth, contar_auth, n_anon;
end $$;
