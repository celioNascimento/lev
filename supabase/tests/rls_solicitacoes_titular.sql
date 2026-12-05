-- Teste de acesso (RLS) de solicitacoes_titular (LGPD, PR 5).
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration 20261207100000_lgpd_solicitacoes_titular.
-- Precisa de pelo menos 1 usuário em auth.users. Termina com um erro DE PROPÓSITO, que desfaz tudo (nada fica gravado). Esperado:
--   authenticated_le=negado | authenticated_grava=negado | anon_le=negado | anon_grava=negado
--   servico_grava=ok | tipo_invalido=negado | estado_invalido=negado | descricao_vazia=negado | descricao_longa=negado
--   final_sem_resposta=negado | final_sem_data=negado | resposta_sem_final_ok=ok | prazo_antes_do_pedido=negado
--   apagar_login_mantem_linha=1 | titular_depois=nulo

do $$
declare
  v_user uuid;
  auth_le text; auth_grava text; anon_le text; anon_grava text; servico text; tipo text; estado text; vazia text; longa text;
  fim_sem_resp text; fim_sem_data text; resp_ok text; prazo text;
  n_depois int; v_titular uuid;
begin
  select id into v_user from auth.users limit 1;
  if v_user is null then
    raise exception 'RESULTADO precisa de ao menos um usuário em auth.users para testar.';
  end if;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    perform 1 from public.solicitacoes_titular;
    auth_le := 'PERMITIDA (ruim)';
  exception when others then auth_le := 'negado';
  end;
  begin
    insert into public.solicitacoes_titular (user_id, tipo, descricao, prazo_em) values (v_user, 'acesso', 'x', now() + interval '15 days');
    auth_grava := 'PERMITIDA (ruim)';
  exception when others then auth_grava := 'negado';
  end;
  execute 'reset role';

  execute 'set local role anon';
  begin
    perform 1 from public.solicitacoes_titular;
    anon_le := 'PERMITIDA (ruim)';
  exception when others then anon_le := 'negado';
  end;
  begin
    insert into public.solicitacoes_titular (user_id, tipo, descricao, prazo_em) values (v_user, 'acesso', 'x', now() + interval '15 days');
    anon_grava := 'PERMITIDA (ruim)';
  exception when others then anon_grava := 'negado';
  end;
  execute 'reset role';

  -- O servidor (chave de serviço) grava; aqui o papel dono da sessão do SQL Editor faz o mesmo papel.
  begin
    insert into public.solicitacoes_titular (user_id, tipo, descricao, prazo_em) values (v_user, 'acesso', 'teste-rls', now() + interval '15 days');
    servico := 'ok';
  exception when others then servico := 'FALHOU: ' || sqlerrm;
  end;
  begin
    insert into public.solicitacoes_titular (user_id, tipo, descricao, prazo_em) values (v_user, 'tipo_falso', 'teste-rls', now() + interval '15 days');
    tipo := 'PERMITIDO (ruim)';
  exception when check_violation then tipo := 'negado';
  end;
  begin
    insert into public.solicitacoes_titular (user_id, tipo, descricao, estado, prazo_em) values (v_user, 'acesso', 'teste-rls', 'estado_falso', now() + interval '15 days');
    estado := 'PERMITIDO (ruim)';
  exception when check_violation then estado := 'negado';
  end;
  begin
    insert into public.solicitacoes_titular (user_id, tipo, descricao, prazo_em) values (v_user, 'acesso', '   ', now() + interval '15 days');
    vazia := 'PERMITIDA (ruim)';
  exception when check_violation then vazia := 'negado';
  end;
  begin
    insert into public.solicitacoes_titular (user_id, tipo, descricao, prazo_em) values (v_user, 'acesso', repeat('a', 2001), now() + interval '15 days');
    longa := 'PERMITIDA (ruim)';
  exception when check_violation then longa := 'negado';
  end;
  -- Resposta final sem texto de resposta.
  begin
    insert into public.solicitacoes_titular (user_id, tipo, descricao, estado, respondida_em, prazo_em)
      values (v_user, 'acesso', 'teste-rls', 'atendida', now(), now() + interval '15 days');
    fim_sem_resp := 'PERMITIDA (ruim)';
  exception when check_violation then fim_sem_resp := 'negado';
  end;
  -- Resposta final sem data de resposta.
  begin
    insert into public.solicitacoes_titular (user_id, tipo, descricao, estado, resposta, prazo_em)
      values (v_user, 'acesso', 'teste-rls', 'negada', 'não há dados', now() + interval '15 days');
    fim_sem_data := 'PERMITIDA (ruim)';
  exception when check_violation then fim_sem_data := 'negado';
  end;
  -- Em andamento pode ter nota de resposta, sem data final.
  begin
    insert into public.solicitacoes_titular (user_id, tipo, descricao, estado, resposta, prazo_em)
      values (v_user, 'correcao', 'teste-rls', 'em_andamento', 'estamos conferindo', now() + interval '15 days');
    resp_ok := 'ok';
  exception when others then resp_ok := 'FALHOU: ' || sqlerrm;
  end;
  -- Prazo antes do pedido.
  begin
    insert into public.solicitacoes_titular (user_id, tipo, descricao, criada_em, prazo_em)
      values (v_user, 'acesso', 'teste-rls', now(), now() - interval '1 day');
    prazo := 'PERMITIDO (ruim)';
  exception when check_violation then prazo := 'negado';
  end;

  -- Apagar o login mantém a linha, sem titular (on delete set null). Usa um usuário descartável criado só neste teste.
  declare
    v_tmp uuid := gen_random_uuid();
  begin
    insert into auth.users (id, email) values (v_tmp, v_tmp || '@t.t');
    insert into public.solicitacoes_titular (user_id, tipo, descricao, prazo_em) values (v_tmp, 'acesso', 'teste-rls-apagar', now() + interval '15 days');
    delete from auth.users where id = v_tmp;
    select count(*), max(user_id::text)::uuid into n_depois, v_titular
      from public.solicitacoes_titular where descricao = 'teste-rls-apagar';
  end;

  raise exception 'RESULTADO authenticated_le=% | authenticated_grava=% | anon_le=% | anon_grava=% | servico_grava=% | tipo_invalido=% | estado_invalido=% | descricao_vazia=% | descricao_longa=% | final_sem_resposta=% | final_sem_data=% | resposta_sem_final_ok=% | prazo_antes_do_pedido=% | apagar_login_mantem_linha=% | titular_depois=%',
    auth_le, auth_grava, anon_le, anon_grava, servico, tipo, estado, vazia, longa, fim_sem_resp, fim_sem_data, resp_ok, prazo,
    n_depois, case when v_titular is null then 'nulo' else 'AINDA IDENTIFICA (ruim)' end;
end $$;
