-- Teste de acesso (RLS) e regras dos links dos itens de projeto. Rode em HOMOLOGAÇÃO (SQL Editor), depois das migrations de projetos.
-- (Supõe que ainda não haja links reais.) Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membro_aal2=1 membro_aal1=0 estranho_aal2=0 anon_erro(-2)=-2 escrita_membro=negada: ...
--   url_javascript=negada url_sem_esquema=negada preco_zero=negada titulo_vazio=negada apagar_item_leva_links=0

do $$
declare
  v_casa uuid; v_user uuid; v_proj uuid; v_item uuid;
  n_aal2 int; n_aal1 int; n_estranho int; n_anon int; n_links int;
  escrita text; url_js text; url_sem text; preco_zero text; titulo_vazio text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  insert into public.projetos (casa_id, nome, tipo) values (v_casa, 'Teste links', 'obra') returning id into v_proj;
  insert into public.projeto_itens (casa_id, projeto_id, nome) values (v_casa, v_proj, 'Piso') returning id into v_item;
  insert into public.projeto_item_links (casa_id, item_id, titulo, url, preco) values (v_casa, v_item, 'Piso A', 'https://loja.exemplo/piso-a', 89.90);

  begin
    insert into public.projeto_item_links (casa_id, item_id, titulo, url) values (v_casa, v_item, 'Ruim', 'javascript:alert(1)');
    url_js := 'PERMITIDA (ruim)';
  exception when check_violation then url_js := 'negada';
  end;
  begin
    insert into public.projeto_item_links (casa_id, item_id, titulo, url) values (v_casa, v_item, 'Ruim', 'loja.exemplo/piso');
    url_sem := 'PERMITIDA (ruim)';
  exception when check_violation then url_sem := 'negada';
  end;
  begin
    insert into public.projeto_item_links (casa_id, item_id, titulo, url, preco) values (v_casa, v_item, 'Ruim', 'https://x.com/a', 0);
    preco_zero := 'PERMITIDA (ruim)';
  exception when check_violation then preco_zero := 'negada';
  end;
  begin
    insert into public.projeto_item_links (casa_id, item_id, titulo, url) values (v_casa, v_item, '', 'https://x.com/a');
    titulo_vazio := 'PERMITIDA (ruim)';
  exception when check_violation then titulo_vazio := 'negada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_aal2 from public.projeto_item_links;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.projeto_item_links;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.projeto_item_links;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    insert into public.projeto_item_links (casa_id, item_id, titulo, url) values (v_casa, v_item, 'Pelo navegador', 'https://x.com/a');
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';
  execute 'set local role anon';
  begin
    perform 1 from public.projeto_item_links;
    n_anon := -1;
  exception when others then n_anon := -2;
  end;
  execute 'reset role';

  delete from public.projeto_itens where id = v_item;
  select count(*) into n_links from public.projeto_item_links where item_id = v_item;

  raise exception 'RESULTADO membro_aal2=% membro_aal1=% estranho_aal2=% anon_erro(-2)=% escrita_membro=% url_javascript=% url_sem_esquema=% preco_zero=% titulo_vazio=% apagar_item_leva_links=%', n_aal2, n_aal1, n_estranho, n_anon, escrita, url_js, url_sem, preco_zero, titulo_vazio, n_links;
end
$$;
