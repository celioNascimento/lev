-- Teste de acesso (RLS) e regras do Muse para agenda: coluna escopo, coluna origem e tabela muse_pedidos.
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261212240000_muse_agenda.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   escopo_padrao=leitura escopo_ruim=negado origem_ruim=negada adulto_aal2=0 anon=0 escrita_authenticated=negada
--   criar_sem_titulo=negado excluir_com_titulo=negado decisao_sem_data=negada validade_ruim=negada hora_ruim=negada
--   apagar_chave_leva_pedido=0

do $$
declare
  v_casa uuid; v_adulto uuid; v_chave uuid;
  escopo_padrao text; escopo_ruim text; origem_ruim text; n_adulto int; n_anon int; escrita text;
  criar_sem_titulo text; excluir_com_titulo text; decisao_sem_data text; validade_ruim text; hora_ruim text; n_apagado int;
begin
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;

  insert into public.chaves_muse (user_id, casa_id, nome, prefixo, hash, expira_em) values (v_adulto, v_casa, 'Chave de teste agenda', 'lev_muse_agd123', repeat('1', 64), now() + interval '7 days') returning id, escopo into v_chave, escopo_padrao;

  begin
    insert into public.chaves_muse (user_id, casa_id, nome, prefixo, hash, expira_em, escopo) values (v_adulto, v_casa, 'x', 'lev_muse_agd456', repeat('2', 64), now() + interval '7 days', 'escrita');
    escopo_ruim := 'PERMITIDO (ruim)';
  exception when check_violation then escopo_ruim := 'negado';
  end;
  begin
    insert into public.quadro_compromissos (casa_id, titulo, dia, origem) values (v_casa, 'Teste origem', current_date, 'outra');
    origem_ruim := 'PERMITIDA (ruim)';
  exception when check_violation then origem_ruim := 'negada';
  end;

  insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, expira_em) values (v_chave, v_adulto, v_casa, 'criar', 'Dentista', current_date + 3, now() + interval '24 hours');

  -- Adulto da casa, com segundo fator, não enxerga nem grava: a tabela não tem política e o acesso está revogado.
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  begin
    select count(*) into n_adulto from public.muse_pedidos;
  exception when insufficient_privilege then n_adulto := 0;
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, expira_em) values (v_chave, v_adulto, v_casa, 'criar', 'Escrita', current_date, now() + interval '1 hour');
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
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, dia, expira_em) values (v_chave, v_adulto, v_casa, 'criar', current_date, now() + interval '1 hour');
    criar_sem_titulo := 'PERMITIDO (ruim)';
  exception when check_violation then criar_sem_titulo := 'negado';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, compromisso_id, expira_em) values (v_chave, v_adulto, v_casa, 'excluir', 'Nao pode', gen_random_uuid(), now() + interval '1 hour');
    excluir_com_titulo := 'PERMITIDO (ruim)';
  exception when check_violation then excluir_com_titulo := 'negado';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, expira_em, decisao) values (v_chave, v_adulto, v_casa, 'criar', 'x', current_date, now() + interval '1 hour', 'confirmado');
    decisao_sem_data := 'PERMITIDA (ruim)';
  exception when check_violation then decisao_sem_data := 'negada';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, criado_em, expira_em) values (v_chave, v_adulto, v_casa, 'criar', 'x', current_date, now(), now() - interval '1 hour');
    validade_ruim := 'PERMITIDA (ruim)';
  exception when check_violation then validade_ruim := 'negada';
  end;
  begin
    insert into public.muse_pedidos (chave_id, user_id, casa_id, acao, titulo, dia, hora_inicio, hora_fim, expira_em) values (v_chave, v_adulto, v_casa, 'criar', 'x', current_date, '10:00', '09:00', now() + interval '1 hour');
    hora_ruim := 'PERMITIDA (ruim)';
  exception when check_violation then hora_ruim := 'negada';
  end;

  delete from public.chaves_muse where id = v_chave;
  select count(*) into n_apagado from public.muse_pedidos where chave_id = v_chave;

  raise exception 'RESULTADO escopo_padrao=% escopo_ruim=% origem_ruim=% adulto_aal2=% anon=% escrita_authenticated=% criar_sem_titulo=% excluir_com_titulo=% decisao_sem_data=% validade_ruim=% hora_ruim=% apagar_chave_leva_pedido=% (erro proposital: desfaz tudo)',
    escopo_padrao, escopo_ruim, origem_ruim, n_adulto, n_anon, escrita, criar_sem_titulo, excluir_com_titulo, decisao_sem_data, validade_ruim, hora_ruim, n_apagado;
end $$;
