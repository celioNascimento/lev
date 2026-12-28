-- Teste de acesso (RLS) e regras dos pedidos do Claude. Rode em HOMOLOGAÇÃO (SQL Editor), depois das migrations
-- 20261228130000_conexoes_mcp e 20261228150000_mcp_pedidos. Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo.
-- Esperado:
--   adulto_aal2=0 anon=0 escrita_authenticated=negada claude_sem_conexao=negado claude_com_chave=negado muse_sem_chave=negado
--   origem_ruim=negada compromisso_claude=ok compromisso_origem_ruim=negado desligar_conexao_apaga_pedidos=0

do $$
declare
  v_casa uuid; v_adulto uuid; v_conexao uuid; v_pedido uuid;
  n_adulto int; n_anon int; escrita text; sem_conexao text; com_chave text; muse_sem_chave text; origem_ruim text;
  comp_claude text; comp_ruim text; n_apagados int;
begin
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;
  insert into public.conexoes_mcp (user_id, casa_id, client_id, nome_do_cliente, host_do_retorno, permissao)
    values (v_adulto, v_casa, gen_random_uuid(), 'Claude (teste)', 'claude.ai', 'leitura_e_escrita') returning id into v_conexao;

  insert into public.muse_pedidos (user_id, casa_id, acao, titulo, dia, expira_em, origem, conexao_id)
    values (v_adulto, v_casa, 'criar', 'Teste do Claude', current_date + 1, now() + interval '1 day', 'claude', v_conexao) returning id into v_pedido;

  -- Adulto da casa, com segundo fator, não enxerga nada: a tabela não tem política.
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  begin
    select count(*) into n_adulto from public.muse_pedidos;
  exception when insufficient_privilege then n_adulto := 0;
  end;
  begin
    insert into public.muse_pedidos (user_id, casa_id, acao, titulo, dia, expira_em, origem, conexao_id)
      values (v_adulto, v_casa, 'criar', 'Escrita', current_date + 1, now() + interval '1 day', 'claude', v_conexao);
    escrita := 'PERMITIDA (ruim)';
  exception when insufficient_privilege then escrita := 'negada';
  end;
  reset role;

  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  begin
    select count(*) into n_anon from public.muse_pedidos;
  exception when insufficient_privilege then n_anon := 0;
  end;
  reset role;

  begin
    insert into public.muse_pedidos (user_id, casa_id, acao, titulo, dia, expira_em, origem)
      values (v_adulto, v_casa, 'criar', 'Sem conexão', current_date + 1, now() + interval '1 day', 'claude');
    sem_conexao := 'PERMITIDO (ruim)';
  exception when check_violation then sem_conexao := 'negado';
  end;
  begin
    insert into public.muse_pedidos (user_id, casa_id, acao, titulo, dia, expira_em, origem, conexao_id, chave_id)
      values (v_adulto, v_casa, 'criar', 'Com chave', current_date + 1, now() + interval '1 day', 'claude', v_conexao, gen_random_uuid());
    com_chave := 'PERMITIDO (ruim)';
  exception when check_violation or foreign_key_violation then com_chave := 'negado';
  end;
  begin
    insert into public.muse_pedidos (user_id, casa_id, acao, titulo, dia, expira_em)
      values (v_adulto, v_casa, 'criar', 'Muse sem chave', current_date + 1, now() + interval '1 day');
    muse_sem_chave := 'PERMITIDO (ruim)';
  exception when check_violation then muse_sem_chave := 'negado';
  end;
  begin
    insert into public.muse_pedidos (user_id, casa_id, acao, titulo, dia, expira_em, origem, conexao_id)
      values (v_adulto, v_casa, 'criar', 'Origem ruim', current_date + 1, now() + interval '1 day', 'outro', v_conexao);
    origem_ruim := 'PERMITIDA (ruim)';
  exception when check_violation then origem_ruim := 'negada';
  end;

  begin
    insert into public.quadro_compromissos (casa_id, criado_por, titulo, dia, origem) values (v_casa, v_adulto, 'Teste via Claude', current_date + 1, 'claude');
    comp_claude := 'ok';
  exception when others then comp_claude := 'NEGADO (ruim): ' || sqlerrm;
  end;
  begin
    insert into public.quadro_compromissos (casa_id, criado_por, titulo, dia, origem) values (v_casa, v_adulto, 'Teste origem ruim', current_date + 1, 'outro');
    comp_ruim := 'PERMITIDO (ruim)';
  exception when check_violation then comp_ruim := 'negado';
  end;

  delete from public.conexoes_mcp where id = v_conexao;
  select count(*) into n_apagados from public.muse_pedidos where id = v_pedido;

  raise exception 'RESULTADO adulto_aal2=% anon=% escrita_authenticated=% claude_sem_conexao=% claude_com_chave=% muse_sem_chave=% origem_ruim=% compromisso_claude=% compromisso_origem_ruim=% desligar_conexao_apaga_pedidos=%',
    n_adulto, n_anon, escrita, sem_conexao, com_chave, muse_sem_chave, origem_ruim, comp_claude, comp_ruim, n_apagados;
end $$;
