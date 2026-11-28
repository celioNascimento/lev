-- Teste de acesso (RLS) da configuração do cartão. Rode em HOMOLOGAÇÃO (SQL Editor).
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membro_aal2=1 membro_aal1=0 estranho_aal2=0 anon_erro(-2)=-2 escrita_membro=negada: ...

do $$
declare
  v_casa uuid; v_user uuid;
  n_aal2 int; n_aal1 int; n_estranho int; n_anon int; n_upd int; escrita text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  -- Tudo isto é desfeito pelo erro final.
  insert into public.config_cartao (casa_id, dia_fechamento, dia_vencimento) values (v_casa, null, 7)
    on conflict (casa_id) do update set dia_fechamento = null, dia_vencimento = 7;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_aal2 from public.config_cartao where casa_id = v_casa;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.config_cartao where casa_id = v_casa;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.config_cartao where casa_id = v_casa;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    update public.config_cartao set dia_vencimento = 9 where casa_id = v_casa;
    get diagnostics n_upd = row_count;
    escrita := case when n_upd = 0 then 'negada: nenhuma linha afetada' else 'PERMITIDA (ruim)' end;
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.config_cartao;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';
  raise exception 'RESULTADO membro_aal2=% membro_aal1=% estranho_aal2=% anon_erro(-2)=% escrita_membro=%', n_aal2, n_aal1, n_estranho, n_anon, escrita;
end
$$;
