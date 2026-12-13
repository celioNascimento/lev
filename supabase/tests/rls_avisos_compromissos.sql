-- Teste de acesso (RLS) dos avisos de compromisso. Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   pref_propria=1 pref_alheia=0 pref_escreve=negada pref_anon=negada env_le=negada env_escreve=negada env_anon=negada duplicada=negada

do $$
declare
  v_user uuid; v_outro uuid;
  pref_propria int; pref_alheia int;
  pref_escreve text; pref_anon text; env_le text; env_escreve text; env_anon text; duplicada text;
begin
  select user_id into v_user from public.casa_membros order by user_id limit 1;
  select user_id into v_outro from public.casa_membros where user_id <> v_user order by user_id limit 1;
  if v_outro is null then raise exception 'precisa de 2 pessoas em casa_membros para o teste'; end if;

  insert into public.avisos_preferencias (user_id, contas) values (v_user, false), (v_outro, true);
  insert into public.avisos_compromissos_enviados (user_id, chave) values (v_user, 'uma_hora:teste:2026-12-14');

  -- A chave é única por pessoa: repetir falha (é isso que impede o aviso repetido).
  begin
    insert into public.avisos_compromissos_enviados (user_id, chave) values (v_user, 'uma_hora:teste:2026-12-14');
    duplicada := 'PERMITIDA (ruim)';
  exception when unique_violation then duplicada := 'negada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into pref_propria from public.avisos_preferencias where user_id = v_user;
  select count(*) into pref_alheia from public.avisos_preferencias where user_id = v_outro;
  begin
    update public.avisos_preferencias set contas = true where user_id = v_user;
    insert into public.avisos_preferencias (user_id) values (gen_random_uuid());
    pref_escreve := 'PERMITIDA (ruim)';
  exception when others then pref_escreve := 'negada';
  end;
  begin
    perform 1 from public.avisos_compromissos_enviados;
    env_le := 'PERMITIDA (ruim)';
  exception when others then env_le := 'negada';
  end;
  begin
    insert into public.avisos_compromissos_enviados (user_id, chave) values (v_user, 'x');
    env_escreve := 'PERMITIDA (ruim)';
  exception when others then env_escreve := 'negada';
  end;
  execute 'reset role';

  execute 'set local role anon';
  begin
    perform 1 from public.avisos_preferencias;
    pref_anon := 'PERMITIDA (ruim)';
  exception when others then pref_anon := 'negada';
  end;
  begin
    perform 1 from public.avisos_compromissos_enviados;
    env_anon := 'PERMITIDA (ruim)';
  exception when others then env_anon := 'negada';
  end;
  execute 'reset role';

  raise exception 'RESULTADO pref_propria=% pref_alheia=% pref_escreve=% pref_anon=% env_le=% env_escreve=% env_anon=% duplicada=%',
    pref_propria, pref_alheia, pref_escreve, pref_anon, env_le, env_escreve, env_anon, duplicada;
end
$$;
