-- Teste de acesso (RLS) do cofre de senhas. Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration.
-- Insere dados FALSOS (nenhuma senha real) e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   item_membro_aal2=1 item_membro_aal1=0 item_estranho_aal2=0 item_anon_erro(-2)=-2 item_escrita=negada: ...
--   perfil_dono_aal2=1 perfil_dono_aal1=0 perfil_outra_pessoa=0 perfil_anon_erro(-2)=-2 perfil_escrita=negada: ...

do $$
declare
  v_casa uuid; v_user uuid; v_outro uuid := gen_random_uuid(); v_item uuid := gen_random_uuid();
  i_aal2 int; i_aal1 int; i_estranho int; i_anon int; i_escrita text;
  p_aal2 int; p_aal1 int; p_outra int; p_anon int; p_escrita text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  insert into public.cofre_perfis (user_id, kdf, salt, vk_mestra, vk_recuperacao, chave_publica, chave_privada_env)
    values (v_user, '{"alg":"argon2id"}'::jsonb, repeat('a', 24), repeat('b', 40), repeat('c', 40), repeat('d', 40), repeat('e', 40));
  insert into public.cofre_itens (id, casa_id, criado_por, iv, blob) values (v_item, v_casa, v_user, repeat('f', 16), repeat('g', 40));

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into i_aal2 from public.cofre_itens where id = v_item;
  select count(*) into p_aal2 from public.cofre_perfis where user_id = v_user;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into i_aal1 from public.cofre_itens where id = v_item;
  select count(*) into p_aal1 from public.cofre_perfis where user_id = v_user;
  -- Uma pessoa que não é da casa (e não é a dona do perfil), mesmo com segundo fator.
  perform set_config('request.jwt.claims', json_build_object('sub', v_outro, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into i_estranho from public.cofre_itens where id = v_item;
  select count(*) into p_outra from public.cofre_perfis where user_id = v_user;
  -- Escrita pelo navegador (papel authenticated) é negada nas duas tabelas.
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.cofre_itens (id, casa_id, criado_por, iv, blob) values (gen_random_uuid(), v_casa, v_user, repeat('f', 16), repeat('g', 40));
    i_escrita := 'PERMITIDA (ruim)';
  exception when others then i_escrita := 'negada: ' || sqlerrm;
  end;
  begin
    update public.cofre_perfis set salt = repeat('z', 24) where user_id = v_user;
    p_escrita := 'PERMITIDA (ruim)';
  exception when others then p_escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.cofre_itens;
    i_anon := -1;
  exception when others then i_anon := -2;
  end;
  begin
    perform 1 from public.cofre_perfis;
    p_anon := -1;
  exception when others then p_anon := -2;
  end;
  execute 'reset role';
  raise exception 'RESULTADO item_membro_aal2=% item_membro_aal1=% item_estranho_aal2=% item_anon_erro(-2)=% item_escrita=% | perfil_dono_aal2=% perfil_dono_aal1=% perfil_outra_pessoa=% perfil_anon_erro(-2)=% perfil_escrita=%',
    i_aal2, i_aal1, i_estranho, i_anon, i_escrita, p_aal2, p_aal1, p_outra, p_anon, p_escrita;
end
$$;
