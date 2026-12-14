-- Teste do banco para a Leitura do Muse (tabela muse_leituras). Rode em HOMOLOGAÇÃO, depois da migration 20261214160000_muse_leituras.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado (tudo "ok", "negado/negada" ou 0):
--   leitura_valida=ok substituir_mesma_pessoa=ok (1 linha) achados_vazio=negado achados_6=negado achados_nao_lista=negado
--   expira_antes_de_enviar=negado expira_em_9_dias=negado authenticated=0 anon=0 escrita_authenticated=negada
--   apagar_chave_leva_leitura=0

do $$
declare
  v_casa uuid; v_adulto uuid; v_chave uuid;
  r text := '';
  n_um int; n_auth int; n_anon int; n_chave int; escrita text;
  um jsonb := '[{"titulo":"Teste","causa":"Causa","acao":"Fazer","tela":"renda","urgente":false}]'::jsonb;
begin
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;
  insert into public.chaves_muse (user_id, casa_id, nome, prefixo, hash, expira_em, escopo) values (v_adulto, v_casa, 'Chave de teste leitura', 'lev_muse_lei123', repeat('6', 64), now() + interval '7 days', 'agenda') returning id into v_chave;

  begin
    insert into public.muse_leituras (user_id, casa_id, chave_id, achados, expira_em) values (v_adulto, v_casa, v_chave, um, now() + interval '7 days');
    r := r || 'leitura_valida=ok ';
  exception when others then r := r || 'leitura_valida=FALHOU:' || sqlerrm || ' ';
  end;
  begin
    insert into public.muse_leituras (user_id, casa_id, chave_id, achados, expira_em) values (v_adulto, v_casa, v_chave, um, now() + interval '7 days')
      on conflict (user_id) do update set achados = excluded.achados, enviada_em = now(), expira_em = excluded.expira_em;
    select count(*) into n_um from public.muse_leituras where user_id = v_adulto;
    r := r || case when n_um = 1 then 'substituir_mesma_pessoa=ok ' else 'substituir_mesma_pessoa=FALHOU ' end;
  exception when others then r := r || 'substituir_mesma_pessoa=FALHOU:' || sqlerrm || ' ';
  end;

  begin
    update public.muse_leituras set achados = '[]'::jsonb where user_id = v_adulto;
    r := r || 'achados_vazio=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'achados_vazio=negado ';
  end;
  begin
    update public.muse_leituras set achados = (select jsonb_agg(um -> 0) from generate_series(1, 6)) where user_id = v_adulto;
    r := r || 'achados_6=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'achados_6=negado ';
  end;
  begin
    update public.muse_leituras set achados = '{"a":1}'::jsonb where user_id = v_adulto;
    r := r || 'achados_nao_lista=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'achados_nao_lista=negado ';
  end;
  begin
    update public.muse_leituras set expira_em = enviada_em - interval '1 hour' where user_id = v_adulto;
    r := r || 'expira_antes_de_enviar=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'expira_antes_de_enviar=negado ';
  end;
  begin
    update public.muse_leituras set expira_em = enviada_em + interval '9 days' where user_id = v_adulto;
    r := r || 'expira_em_9_dias=PERMITIDO(ruim) ';
  exception when check_violation then r := r || 'expira_em_9_dias=negado ';
  end;

  -- Adulto da casa, com segundo fator, não enxerga nem grava: a tabela não tem política e o acesso está revogado.
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  begin
    select count(*) into n_auth from public.muse_leituras;
  exception when insufficient_privilege then n_auth := 0;
  end;
  begin
    insert into public.muse_leituras (user_id, casa_id, chave_id, achados, expira_em) values (v_adulto, v_casa, v_chave, um, now() + interval '1 day');
    escrita := 'PERMITIDA (ruim)';
  exception when insufficient_privilege then escrita := 'negada';
  end;
  reset role;

  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  begin
    select count(*) into n_anon from public.muse_leituras;
  exception when insufficient_privilege then n_anon := 0;
  end;
  reset role;

  delete from public.chaves_muse where id = v_chave;
  select count(*) into n_chave from public.muse_leituras where chave_id = v_chave;

  raise exception 'RESULTADO % authenticated=% anon=% escrita_authenticated=% apagar_chave_leva_leitura=% (erro proposital: desfaz tudo)', r, n_auth, n_anon, escrita, n_chave;
end $$;
