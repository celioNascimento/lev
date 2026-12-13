-- Teste do banco para o pedido de conta do Muse: ação 'conta' e as colunas valor, grupo e sub em muse_pedidos.
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261213030000_muse_pedidos_conta.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   conta_valida=ok pedidos_antigos_validos=ok acao_ruim=negada sem_valor=negada sem_grupo=negada valor_zero=negado nome_curto=negado
--   com_hora=negada valor_em_compromisso=negado grupo_em_exclusao=negado authenticated=0 anon=0 escrita_authenticated=negada
--   apagar_chave_leva_pedido=0

do $$
declare
  v_casa uuid; v_adulto uuid; v_chave uuid;
  conta_valida text; antigos text; acao_ruim text; sem_valor text; sem_grupo text; valor_zero text; nome_curto text;
  com_hora text; valor_em_compromisso text; grupo_em_exclusao text; n_auth int; n_anon int; escrita text; n_apagado int;
begin
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;

  insert into public.chaves_muse (user_id, casa_id, nome, prefixo, hash, expira_em, escopo) values (v_adulto, v_casa, 'Chave de teste conta', 'lev_muse_cta123', repeat('3', 64), now() + interval '7 days', 'agenda') returning id into v_chave;

  -- Pedido de conta válido: nome em titulo, vencimento em dia, valor e categoria; sub é opcional.
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, sub, expira_em) values (v_chave, v_adulto, v_casa, 'conta', 'Ingresso cinema', current_date + 5, 80.50, 'Lazer', 'Cinema', now() + interval '24 hours');
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'conta', 'Dentista', current_date, 150, 'Saúde', now() + interval '24 hours');
    conta_valida := 'ok';
  exception when others then conta_valida := 'FALHOU: ' || sqlerrm;
  end;

  -- Os pedidos de compromisso (criar e excluir) que já existem continuam válidos, com as colunas novas nulas.
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, expira_em) values (v_chave, v_adulto, v_casa, 'criar', 'Dentista', current_date + 3, now() + interval '24 hours');
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, compromisso_id, expira_em) values (v_chave, v_adulto, v_casa, 'excluir', gen_random_uuid(), now() + interval '24 hours');
    antigos := 'ok';
  exception when others then antigos := 'FALHOU: ' || sqlerrm;
  end;

  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'pagar', 'x1', current_date, 10, 'Lazer', now() + interval '1 hour');
    acao_ruim := 'PERMITIDA (ruim)';
  exception when check_violation then acao_ruim := 'negada';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'conta', 'Sem valor', current_date, 'Lazer', now() + interval '1 hour');
    sem_valor := 'PERMITIDA (ruim)';
  exception when check_violation then sem_valor := 'negada';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, expira_em) values (v_chave, v_adulto, v_casa, 'conta', 'Sem grupo', current_date, 10, now() + interval '1 hour');
    sem_grupo := 'PERMITIDA (ruim)';
  exception when check_violation then sem_grupo := 'negada';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'conta', 'Valor zero', current_date, 0, 'Lazer', now() + interval '1 hour');
    valor_zero := 'PERMITIDO (ruim)';
  exception when check_violation then valor_zero := 'negado';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'conta', 'x', current_date, 10, 'Lazer', now() + interval '1 hour');
    nome_curto := 'PERMITIDO (ruim)';
  exception when check_violation then nome_curto := 'negado';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, hora_inicio, valor, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'conta', 'Com hora', current_date, '10:00', 10, 'Lazer', now() + interval '1 hour');
    com_hora := 'PERMITIDA (ruim)';
  exception when check_violation then com_hora := 'negada';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, expira_em) values (v_chave, v_adulto, v_casa, 'criar', 'Compromisso', current_date, 10, now() + interval '1 hour');
    valor_em_compromisso := 'PERMITIDO (ruim)';
  exception when check_violation then valor_em_compromisso := 'negado';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, compromisso_id, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'excluir', gen_random_uuid(), 'Lazer', now() + interval '1 hour');
    grupo_em_exclusao := 'PERMITIDO (ruim)';
  exception when check_violation then grupo_em_exclusao := 'negado';
  end;

  -- Adulto da casa, com segundo fator, não enxerga nem grava: a tabela não tem política e o acesso está revogado.
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  begin
    select count(*) into n_auth from public.muse_pedidos;
  exception when insufficient_privilege then n_auth := 0;
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'conta', 'Escrita', current_date, 10, 'Lazer', now() + interval '1 hour');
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

  delete from public.chaves_muse where id = v_chave;
  select count(*) into n_apagado from public.muse_pedidos where chave_id = v_chave;

  raise exception 'RESULTADO conta_valida=% pedidos_antigos_validos=% acao_ruim=% sem_valor=% sem_grupo=% valor_zero=% nome_curto=% com_hora=% valor_em_compromisso=% grupo_em_exclusao=% authenticated=% anon=% escrita_authenticated=% apagar_chave_leva_pedido=% (erro proposital: desfaz tudo)',
    conta_valida, antigos, acao_ruim, sem_valor, sem_grupo, valor_zero, nome_curto, com_hora, valor_em_compromisso, grupo_em_exclusao, n_auth, n_anon, escrita, n_apagado;
end $$;
