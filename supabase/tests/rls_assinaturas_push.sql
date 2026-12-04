-- Teste de acesso (RLS) das assinaturas de aviso no celular. Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration.
-- Insere um dado falso e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membro_le=negada anon_le=negada membro_escreve=negada

do $$
declare
  v_user uuid;
  membro_le text; anon_le text; membro_escreve text;
begin
  select user_id into v_user from public.casa_membros limit 1;
  insert into public.assinaturas_push (user_id, endpoint, p256dh, auth)
    values (v_user, 'https://push.exemplo.teste/rls', 'chave', 'segredo');

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    perform 1 from public.assinaturas_push;
    membro_le := 'PERMITIDA (ruim)';
  exception when others then membro_le := 'negada';
  end;
  begin
    insert into public.assinaturas_push (user_id, endpoint, p256dh, auth) values (v_user, 'https://push.exemplo.teste/rls2', 'c', 's');
    membro_escreve := 'PERMITIDA (ruim)';
  exception when others then membro_escreve := 'negada';
  end;
  execute 'reset role';

  execute 'set local role anon';
  begin
    perform 1 from public.assinaturas_push;
    anon_le := 'PERMITIDA (ruim)';
  exception when others then anon_le := 'negada';
  end;
  execute 'reset role';

  raise exception 'RESULTADO membro_le=% anon_le=% membro_escreve=%', membro_le, anon_le, membro_escreve;
end
$$;
