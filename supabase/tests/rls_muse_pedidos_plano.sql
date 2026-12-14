-- Teste do banco para o pedido de plano do Muse: ação 'plano' em muse_pedidos.
-- Rode em HOMOLOGAÇÃO, depois da migration 20261213220000_muse_pedidos_plano.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   plano_valido=ok pedidos_antigos_validos=ok sem_valor=negado valor_zero=negado sem_grupo=negado com_sub=negado com_nota=negado
--   com_compromisso_id=negado acao_ruim=negada authenticated=0 anon=0 escrita_authenticated=negada

do $$
declare
  v_casa uuid; v_adulto uuid; v_chave uuid;
  plano_valido text; antigos text; sem_valor text; valor_zero text; sem_grupo text; com_sub text; com_nota text; com_comp text; acao_ruim text;
  n_auth int; n_anon int; escrita text;
begin
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;

  insert into public.chaves_muse (user_id, casa_id, nome, prefixo, hash, expira_em, escopo) values (v_adulto, v_casa, 'Chave de teste plano', 'lev_muse_pln123', repeat('4', 64), now() + interval '7 days', 'agenda') returning id into v_chave;

  -- Plano válido: compromisso (titulo, dia, hora e local opcionais) mais valor > 0 e grupo.
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, hora_inicio, hora_fim, local, valor, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'plano', 'Jantar de aniversário de casamento', current_date + 30, '20:00', '22:30', 'Restaurante', 450.00, 'Comer fora', now() + interval '24 hours');
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'plano', 'Viagem de fim de semana', current_date + 40, 1800, 'Lazer', now() + interval '24 hours');
    plano_valido := 'ok';
  exception when others then plano_valido := 'FALHOU: ' || sqlerrm;
  end;

  -- Os pedidos que já existiam continuam válidos.
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, expira_em) values (v_chave, v_adulto, v_casa, 'criar', 'Dentista', current_date + 3, now() + interval '24 hours');
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, compromisso_id, expira_em) values (v_chave, v_adulto, v_casa, 'excluir', gen_random_uuid(), now() + interval '24 hours');
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'conta', 'Dentista', current_date, 150, 'Saúde', now() + interval '24 hours');
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, expira_em) values (v_chave, v_adulto, v_casa, 'gasto', 'Padaria', current_date, 20, now() + interval '24 hours');
    antigos := 'ok';
  exception when others then antigos := 'FALHOU: ' || sqlerrm;
  end;

  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'plano', 'Sem valor', current_date + 3, 'Lazer', now() + interval '1 hour');
    sem_valor := 'PERMITIDO (ruim)';
  exception when check_violation then sem_valor := 'negado';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'plano', 'Valor zero', current_date + 3, 0, 'Lazer', now() + interval '1 hour');
    valor_zero := 'PERMITIDO (ruim)';
  exception when check_violation then valor_zero := 'negado';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, expira_em) values (v_chave, v_adulto, v_casa, 'plano', 'Sem grupo', current_date + 3, 100, now() + interval '1 hour');
    sem_grupo := 'PERMITIDO (ruim)';
  exception when check_violation then sem_grupo := 'negado';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, sub, expira_em) values (v_chave, v_adulto, v_casa, 'plano', 'Com sub', current_date + 3, 100, 'Lazer', 'Cinema', now() + interval '1 hour');
    com_sub := 'PERMITIDO (ruim)';
  exception when check_violation then com_sub := 'negado';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, nota, expira_em) values (v_chave, v_adulto, v_casa, 'plano', 'Com nota', current_date + 3, 100, 'Lazer', 'texto', now() + interval '1 hour');
    com_nota := 'PERMITIDO (ruim)';
  exception when check_violation then com_nota := 'negado';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, compromisso_id, expira_em) values (v_chave, v_adulto, v_casa, 'plano', 'Com id', current_date + 3, 100, 'Lazer', gen_random_uuid(), now() + interval '1 hour');
    com_comp := 'PERMITIDO (ruim)';
  exception when check_violation then com_comp := 'negado';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'planejar', 'x1', current_date, 10, 'Lazer', now() + interval '1 hour');
    acao_ruim := 'PERMITIDA (ruim)';
  exception when check_violation then acao_ruim := 'negada';
  end;

  -- Adulto da casa, com segundo fator, não enxerga nem grava: a tabela não tem política e o acesso está revogado.
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  begin
    select count(*) into n_auth from public.muse_pedidos;
  exception when insufficient_privilege then n_auth := 0;
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'plano', 'Escrita', current_date + 3, 10, 'Lazer', now() + interval '1 hour');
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

  raise exception 'RESULTADO plano_valido=% pedidos_antigos_validos=% sem_valor=% valor_zero=% sem_grupo=% com_sub=% com_nota=% com_compromisso_id=% acao_ruim=% authenticated=% anon=% escrita_authenticated=% (erro proposital: desfaz tudo)',
    plano_valido, antigos, sem_valor, valor_zero, sem_grupo, com_sub, com_nota, com_comp, acao_ruim, n_auth, n_anon, escrita;
end $$;
