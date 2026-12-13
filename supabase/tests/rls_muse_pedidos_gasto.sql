-- Teste do banco para o pedido de gasto do Muse: ação 'gasto' e a coluna nota em muse_pedidos.
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261213200000_muse_pedidos_gasto.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   gasto_valido=ok gasto_sem_categoria=ok pedidos_antigos_validos=ok acao_ruim=negada sem_valor=negado valor_zero=negado descricao_curta=negada
--   sub_sem_grupo=negada nota_longa=negada com_hora=negada nota_em_conta=negada nota_em_compromisso=negada authenticated=0 anon=0
--   escrita_authenticated=negada apagar_chave_leva_pedido=0

do $$
declare
  v_casa uuid; v_adulto uuid; v_chave uuid;
  gasto_valido text; sem_categoria text; antigos text; acao_ruim text; sem_valor text; valor_zero text; descricao_curta text; sub_sem_grupo text;
  nota_longa text; com_hora text; nota_em_conta text; nota_em_compromisso text; n_auth int; n_anon int; escrita text; n_apagado int;
begin
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;

  insert into public.chaves_muse (user_id, casa_id, nome, prefixo, hash, expira_em, escopo) values (v_adulto, v_casa, 'Chave de teste gasto', 'lev_muse_gst123', repeat('4', 64), now() + interval '7 days', 'agenda') returning id into v_chave;

  -- Pedido de gasto válido: descrição em titulo, data em dia, valor, categoria e nota opcionais.
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, sub, nota, expira_em) values (v_chave, v_adulto, v_casa, 'gasto', 'Pipoca no cinema', current_date - 1, 42.90, 'Lazer', 'Cinema', 'Com as crianças', now() + interval '24 hours');
    gasto_valido := 'ok';
  exception when others then gasto_valido := 'FALHOU: ' || sqlerrm;
  end;

  -- Só descrição, data e valor: sem categoria e sem nota.
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, expira_em) values (v_chave, v_adulto, v_casa, 'gasto', 'Padaria', current_date, 15, now() + interval '24 hours');
    sem_categoria := 'ok';
  exception when others then sem_categoria := 'FALHOU: ' || sqlerrm;
  end;

  -- Os pedidos que já existem (compromisso e conta) continuam válidos, com a nota nula.
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, expira_em) values (v_chave, v_adulto, v_casa, 'criar', 'Dentista', current_date + 3, now() + interval '24 hours');
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, compromisso_id, expira_em) values (v_chave, v_adulto, v_casa, 'excluir', gen_random_uuid(), now() + interval '24 hours');
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, expira_em) values (v_chave, v_adulto, v_casa, 'conta', 'Dentista', current_date, 150, 'Saúde', now() + interval '24 hours');
    antigos := 'ok';
  exception when others then antigos := 'FALHOU: ' || sqlerrm;
  end;

  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, expira_em) values (v_chave, v_adulto, v_casa, 'pagar', 'x1', current_date, 10, now() + interval '1 hour');
    acao_ruim := 'PERMITIDA (ruim)';
  exception when check_violation then acao_ruim := 'negada';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, expira_em) values (v_chave, v_adulto, v_casa, 'gasto', 'Sem valor', current_date, now() + interval '1 hour');
    sem_valor := 'PERMITIDO (ruim)';
  exception when check_violation then sem_valor := 'negado';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, expira_em) values (v_chave, v_adulto, v_casa, 'gasto', 'Valor zero', current_date, 0, now() + interval '1 hour');
    valor_zero := 'PERMITIDO (ruim)';
  exception when check_violation then valor_zero := 'negado';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, expira_em) values (v_chave, v_adulto, v_casa, 'gasto', 'x', current_date, 10, now() + interval '1 hour');
    descricao_curta := 'PERMITIDA (ruim)';
  exception when check_violation then descricao_curta := 'negada';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, sub, expira_em) values (v_chave, v_adulto, v_casa, 'gasto', 'Sub sem grupo', current_date, 10, 'Cinema', now() + interval '1 hour');
    sub_sem_grupo := 'PERMITIDA (ruim)';
  exception when check_violation then sub_sem_grupo := 'negada';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, nota, expira_em) values (v_chave, v_adulto, v_casa, 'gasto', 'Nota longa', current_date, 10, repeat('a', 201), now() + interval '1 hour');
    nota_longa := 'PERMITIDA (ruim)';
  exception when check_violation then nota_longa := 'negada';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, hora_inicio, valor, expira_em) values (v_chave, v_adulto, v_casa, 'gasto', 'Com hora', current_date, '10:00', 10, now() + interval '1 hour');
    com_hora := 'PERMITIDA (ruim)';
  exception when check_violation then com_hora := 'negada';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, grupo, nota, expira_em) values (v_chave, v_adulto, v_casa, 'conta', 'Conta com nota', current_date, 10, 'Lazer', 'x', now() + interval '1 hour');
    nota_em_conta := 'PERMITIDA (ruim)';
  exception when check_violation then nota_em_conta := 'negada';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, nota, expira_em) values (v_chave, v_adulto, v_casa, 'criar', 'Compromisso', current_date, 'x', now() + interval '1 hour');
    nota_em_compromisso := 'PERMITIDA (ruim)';
  exception when check_violation then nota_em_compromisso := 'negada';
  end;

  -- Adulto da casa, com segundo fator, não enxerga nem grava: a tabela não tem política e o acesso está revogado.
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  begin
    select count(*) into n_auth from public.muse_pedidos;
  exception when insufficient_privilege then n_auth := 0;
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, valor, expira_em) values (v_chave, v_adulto, v_casa, 'gasto', 'Escrita', current_date, 10, now() + interval '1 hour');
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

  raise exception 'RESULTADO gasto_valido=% gasto_sem_categoria=% pedidos_antigos_validos=% acao_ruim=% sem_valor=% valor_zero=% descricao_curta=% sub_sem_grupo=% nota_longa=% com_hora=% nota_em_conta=% nota_em_compromisso=% authenticated=% anon=% escrita_authenticated=% apagar_chave_leva_pedido=% (erro proposital: desfaz tudo)',
    gasto_valido, sem_categoria, antigos, acao_ruim, sem_valor, valor_zero, descricao_curta, sub_sem_grupo, nota_longa, com_hora, nota_em_conta, nota_em_compromisso, n_auth, n_anon, escrita, n_apagado;
end $$;
