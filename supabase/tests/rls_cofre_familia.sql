-- Teste de acesso (RLS) do cofre da FAMÍLIA (PR 2). Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration cofre_familia.
-- Usa dados FALSOS (nenhuma senha nem chave real) e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   chave_dona_aal2=1 chave_dona_aal1=0 chave_outro_membro=0 chave_estranho=0 chave_anon_erro(-2)=-2 chave_escrita=negada: ...
--   chave_fora_da_familia=recusada chave_sem_cofre=recusada chave_segunda_origem=recusada
--   membros_aal2=<n da casa> membros_aal1=0 membros_estranho=0 liberado_antes_da_saida=1
--   saida_envelope_apagado=sim saida_aviso=1 aviso_visto_pelo_outro=1 aviso_visto_pelo_estranho=0 aviso_dispensado=true aviso_depois=0 dispensar_estranho=false
--   saida_sem_chave_sem_aviso=sim

do $$
declare
  v_casa uuid; v_pessoal uuid; v_a uuid; v_b uuid; v_c uuid; v_estranho uuid := gen_random_uuid(); v_aviso uuid;
  k_aal2 int; k_aal1 int; k_outro int; k_estranho int; k_anon int; k_escrita text;
  k_fora text; k_sem_cofre text; k_origem text;
  m_aal2 int; m_aal1 int; m_estranho int; m_total int; liberado_antes int;
  s_env text; s_aviso int; s_outro int; s_estranho int; s_disp boolean; s_depois int; s_disp_estranho boolean; s_sem_aviso text;
begin
  -- Uma casa de FAMÍLIA com pelo menos 3 membros reais: A (quem ativa), B (liberado) e C (nunca liberado).
  select c.id into v_casa from public.casas c where c.tipo = 'familia' and (select count(*) from public.casa_membros m where m.casa_id = c.id) >= 3 limit 1;
  if v_casa is null then raise exception 'PRECISA de uma casa de família com 3 membros para este teste'; end if;
  select user_id into v_a from public.casa_membros where casa_id = v_casa order by criado_em limit 1 offset 0;
  select user_id into v_b from public.casa_membros where casa_id = v_casa order by criado_em limit 1 offset 1;
  select user_id into v_c from public.casa_membros where casa_id = v_casa order by criado_em limit 1 offset 2;
  select count(*) into m_total from public.casa_membros where casa_id = v_casa;
  select c.id into v_pessoal from public.casas c where c.tipo = 'pessoal' and c.dono_id = v_a limit 1;

  -- Cofres falsos para A e B (C fica SEM cofre, para testar a recusa).
  insert into public.cofre_perfis (user_id, kdf, salt, vk_mestra, vk_recuperacao, chave_publica, chave_privada_env)
    values (v_a, '{"alg":"argon2id"}'::jsonb, repeat('a', 24), repeat('b', 40), repeat('c', 40), repeat('d', 40), repeat('e', 40)),
           (v_b, '{"alg":"argon2id"}'::jsonb, repeat('a', 24), repeat('b', 40), repeat('c', 40), repeat('f', 40), repeat('e', 40))
    on conflict (user_id) do nothing;

  -- Regras do gatilho de conferência (o servidor também confere; aqui é a defesa do banco).
  begin
    insert into public.cofre_chave_casa (casa_id, user_id, de_user_id, de_chave_publica, envelope) values (v_pessoal, v_a, v_a, repeat('d', 40), repeat('g', 40));
    k_fora := 'PERMITIDA (ruim)';
  exception when others then k_fora := 'recusada';
  end;
  begin
    insert into public.cofre_chave_casa (casa_id, user_id, de_user_id, de_chave_publica, envelope) values (v_casa, v_c, v_a, repeat('d', 40), repeat('g', 40));
    k_sem_cofre := 'PERMITIDA (ruim)';
  exception when others then k_sem_cofre := 'recusada';
  end;

  -- A ativa a Família (cria a chave); B é liberado por A.
  insert into public.cofre_chave_casa (casa_id, user_id, de_user_id, de_chave_publica, envelope) values (v_casa, v_a, v_a, repeat('d', 40), repeat('g', 40));
  insert into public.cofre_chave_casa (casa_id, user_id, de_user_id, de_chave_publica, envelope) values (v_casa, v_b, v_a, repeat('d', 40), repeat('h', 40));
  -- Uma segunda "criação da chave" na mesma casa é recusada.
  begin
    insert into public.cofre_chave_casa (casa_id, user_id, de_user_id, de_chave_publica, envelope) values (v_casa, v_b, v_b, repeat('f', 40), repeat('i', 40));
    k_origem := 'PERMITIDA (ruim)';
  exception when others then k_origem := 'recusada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into k_aal2 from public.cofre_chave_casa where casa_id = v_casa and user_id = v_a;
  select count(*) into k_outro from public.cofre_chave_casa where user_id = v_b;     -- A não enxerga o envelope de B
  select count(*) into m_aal2 from public.cofre_membros(v_casa);
  select count(*) into liberado_antes from public.cofre_membros(v_casa) where liberado and user_id = v_b;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into k_aal1 from public.cofre_chave_casa where casa_id = v_casa and user_id = v_a;
  select count(*) into m_aal1 from public.cofre_membros(v_casa);
  perform set_config('request.jwt.claims', json_build_object('sub', v_estranho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into k_estranho from public.cofre_chave_casa where casa_id = v_casa;
  select count(*) into m_estranho from public.cofre_membros(v_casa);
  -- Escrita pelo navegador é negada.
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.cofre_chave_casa (casa_id, user_id, de_user_id, de_chave_publica, envelope) values (v_casa, v_c, v_a, repeat('d', 40), repeat('g', 40));
    k_escrita := 'PERMITIDA (ruim)';
  exception when others then k_escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.cofre_chave_casa;
    k_anon := -1;
  exception when others then k_anon := -2;
  end;
  execute 'reset role';

  -- B SAI da casa (quem remove é o dono, pelo painel): o envelope some e nasce o aviso para os outros.
  delete from public.casa_membros where casa_id = v_casa and user_id = v_b;
  select case when exists (select 1 from public.cofre_chave_casa where casa_id = v_casa and user_id = v_b) then 'NAO (ruim)' else 'sim' end into s_env;
  select count(*), min(id::text)::uuid into s_aviso, v_aviso from public.cofre_avisos_saida where casa_id = v_casa;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into s_outro from public.cofre_avisos_saida where casa_id = v_casa;
  perform set_config('request.jwt.claims', json_build_object('sub', v_estranho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into s_estranho from public.cofre_avisos_saida where casa_id = v_casa;
  select public.cofre_dispensar_aviso(v_aviso) into s_disp_estranho;
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select public.cofre_dispensar_aviso(v_aviso) into s_disp;
  select count(*) into s_depois from public.cofre_avisos_saida where casa_id = v_casa;
  execute 'reset role';

  -- Quem sai SEM ter a chave (C) não gera aviso.
  delete from public.casa_membros where casa_id = v_casa and user_id = v_c;
  select case when (select count(*) from public.cofre_avisos_saida where casa_id = v_casa) = 1 then 'sim' else 'NAO (ruim)' end into s_sem_aviso;

  raise exception 'RESULTADO chave_dona_aal2=% chave_dona_aal1=% chave_outro_membro=% chave_estranho=% chave_anon_erro(-2)=% chave_escrita=% | chave_fora_da_familia=% chave_sem_cofre=% chave_segunda_origem=% | membros_aal2=% (casa tem %) membros_aal1=% membros_estranho=% liberado_antes_da_saida=% | saida_envelope_apagado=% saida_aviso=% aviso_visto_pelo_outro=% aviso_visto_pelo_estranho=% dispensar_estranho=% aviso_dispensado=% aviso_depois=% | saida_sem_chave_sem_aviso=%',
    k_aal2, k_aal1, k_outro, k_estranho, k_anon, k_escrita, k_fora, k_sem_cofre, k_origem, m_aal2, m_total, m_aal1, m_estranho, liberado_antes, s_env, s_aviso, s_outro, s_estranho, s_disp_estranho, s_disp, s_depois, s_sem_aviso;
end
$$;
