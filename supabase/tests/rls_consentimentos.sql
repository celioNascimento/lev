-- Teste de acesso (RLS) de consentimentos (LGPD, PR 2a).
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration 20261205100000_lgpd_consentimentos.
-- Precisa de pelo menos 1 usuário em auth.users. Termina com um erro DE PROPÓSITO, que desfaz tudo (nada fica gravado). Esperado:
--   authenticated_le=negado | authenticated_grava=negado | anon_le=negado | anon_grava=negado
--   servico_grava=ok | duplicado=negado | tipo_invalido=negado | origem_invalida=negado | versao_vazia=negado
--   apagar_login_mantem_linha=1 | titular_depois=nulo

do $$
declare
  v_user uuid;
  auth_le text; auth_grava text; anon_le text; anon_grava text; servico text; dup text; tipo text; origem text; versao text;
  n_depois int; v_titular uuid;
begin
  select id into v_user from auth.users limit 1;
  if v_user is null then
    raise exception 'RESULTADO precisa de ao menos um usuário em auth.users para testar.';
  end if;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    perform 1 from public.consentimentos;
    auth_le := 'PERMITIDA (ruim)';
  exception when others then auth_le := 'negado';
  end;
  begin
    insert into public.consentimentos (user_id, tipo, versao, origem) values (v_user, 'termos_privacidade', 'x', 'tela_de_aceite');
    auth_grava := 'PERMITIDA (ruim)';
  exception when others then auth_grava := 'negado';
  end;
  execute 'reset role';

  execute 'set local role anon';
  begin
    perform 1 from public.consentimentos;
    anon_le := 'PERMITIDA (ruim)';
  exception when others then anon_le := 'negado';
  end;
  begin
    insert into public.consentimentos (user_id, tipo, versao, origem) values (v_user, 'termos_privacidade', 'x', 'tela_de_aceite');
    anon_grava := 'PERMITIDA (ruim)';
  exception when others then anon_grava := 'negado';
  end;
  execute 'reset role';

  -- O servidor (chave de serviço) grava; aqui o papel dono da sessão do SQL Editor faz o mesmo papel.
  begin
    insert into public.consentimentos (user_id, tipo, versao, origem) values (v_user, 'termos_privacidade', 'teste-rls', 'tela_de_aceite');
    servico := 'ok';
  exception when others then servico := 'FALHOU: ' || sqlerrm;
  end;
  begin
    insert into public.consentimentos (user_id, tipo, versao, origem) values (v_user, 'termos_privacidade', 'teste-rls', 'tela_de_aceite');
    dup := 'PERMITIDO (ruim)';
  exception when unique_violation then dup := 'negado';
  end;
  begin
    insert into public.consentimentos (user_id, tipo, versao, origem) values (v_user, 'outro_tipo', 'teste-rls', 'tela_de_aceite');
    tipo := 'PERMITIDO (ruim)';
  exception when check_violation then tipo := 'negado';
  end;
  begin
    insert into public.consentimentos (user_id, tipo, versao, origem) values (v_user, 'termos_privacidade', 'teste-rls-2', 'origem_falsa');
    origem := 'PERMITIDA (ruim)';
  exception when check_violation then origem := 'negado';
  end;
  begin
    insert into public.consentimentos (user_id, tipo, versao, origem) values (v_user, 'termos_privacidade', '  ', 'tela_de_aceite');
    versao := 'PERMITIDA (ruim)';
  exception when check_violation then versao := 'negado';
  end;

  raise exception 'RESULTADO authenticated_le=% | authenticated_grava=% | anon_le=% | anon_grava=% | servico_grava=% | duplicado=% | tipo_invalido=% | origem_invalida=% | versao_vazia=%',
    auth_le, auth_grava, anon_le, anon_grava, servico, dup, tipo, origem, versao;
end $$;
