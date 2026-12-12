-- Teste de acesso (RLS) e regras da tabela chaves_muse. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261212220000_chaves_muse.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   adulto_aal2=0 anon=0 escrita_authenticated=negada prefixo_ruim=negado hash_ruim=negado hash_repetido=negado validade_ruim=negada nome_vazio=negado
--   apagar_usuario_leva_chave=0

do $$
declare
  v_casa uuid; v_adulto uuid; v_outro uuid := gen_random_uuid();
  n_adulto int; n_anon int; escrita text; prefixo_ruim text; hash_ruim text; hash_rep text; validade_ruim text; nome_vazio text; n_apagado int;
  h1 text := repeat('a', 64);
begin
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;
  insert into auth.users (id, aud, role, email) values (v_outro, 'authenticated', 'authenticated', 'teste-chave-muse@example.invalid');

  insert into public.chaves_muse (user_id, casa_id, nome, prefixo, hash, expira_em) values (v_adulto, v_casa, 'Chave de teste', 'lev_muse_abc123', h1, now() + interval '7 days');
  insert into public.chaves_muse (user_id, casa_id, nome, prefixo, hash, expira_em) values (v_outro, v_casa, 'Outra', 'lev_muse_xyz789', repeat('b', 64), now() + interval '7 days');

  -- Adulto da casa, com segundo fator, não enxerga nada: a tabela não tem política.
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  begin
    select count(*) into n_adulto from public.chaves_muse;
  exception when insufficient_privilege then n_adulto := 0;
  end;
  begin
    insert into public.chaves_muse (user_id, casa_id, nome, prefixo, hash, expira_em) values (v_adulto, v_casa, 'Escrita', 'lev_muse_qwe456', repeat('c', 64), now() + interval '7 days');
    escrita := 'PERMITIDA (ruim)';
  exception when insufficient_privilege then escrita := 'negada';
  end;
  reset role;

  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  begin
    select count(*) into n_anon from public.chaves_muse;
  exception when insufficient_privilege then n_anon := 0;
  end;
  reset role;

  begin
    insert into public.chaves_muse (user_id, casa_id, nome, prefixo, hash, expira_em) values (v_adulto, v_casa, 'x', 'lev_muse_curto', repeat('d', 64), now() + interval '7 days');
    prefixo_ruim := 'PERMITIDO (ruim)';
  exception when check_violation then prefixo_ruim := 'negado';
  end;
  begin
    insert into public.chaves_muse (user_id, casa_id, nome, prefixo, hash, expira_em) values (v_adulto, v_casa, 'x', 'lev_muse_aaaaaa', 'nao-e-hash', now() + interval '7 days');
    hash_ruim := 'PERMITIDO (ruim)';
  exception when check_violation then hash_ruim := 'negado';
  end;
  begin
    insert into public.chaves_muse (user_id, casa_id, nome, prefixo, hash, expira_em) values (v_adulto, v_casa, 'x', 'lev_muse_bbbbbb', h1, now() + interval '7 days');
    hash_rep := 'PERMITIDO (ruim)';
  exception when unique_violation then hash_rep := 'negado';
  end;
  begin
    insert into public.chaves_muse (user_id, casa_id, nome, prefixo, hash, criada_em, expira_em) values (v_adulto, v_casa, 'x', 'lev_muse_cccccc', repeat('e', 64), now(), now() - interval '1 day');
    validade_ruim := 'PERMITIDA (ruim)';
  exception when check_violation then validade_ruim := 'negada';
  end;
  begin
    insert into public.chaves_muse (user_id, casa_id, nome, prefixo, hash, expira_em) values (v_adulto, v_casa, '   ', 'lev_muse_dddddd', repeat('f', 64), now() + interval '7 days');
    nome_vazio := 'PERMITIDO (ruim)';
  exception when check_violation then nome_vazio := 'negado';
  end;

  delete from auth.users where id = v_outro;
  select count(*) into n_apagado from public.chaves_muse where user_id = v_outro;

  raise exception 'RESULTADO adulto_aal2=% anon=% escrita_authenticated=% prefixo_ruim=% hash_ruim=% hash_repetido=% validade_ruim=% nome_vazio=% apagar_usuario_leva_chave=% (erro proposital: desfaz tudo)',
    n_adulto, n_anon, escrita, prefixo_ruim, hash_ruim, hash_rep, validade_ruim, nome_vazio, n_apagado;
end $$;
