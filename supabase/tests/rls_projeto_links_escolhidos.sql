-- Teste da marca "escolhido" nos links dos itens de projeto. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration
-- 20261130120000_projeto_links_escolhidos. Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   padrao_escolhido=false escolher_com_preco=true escolher_sem_preco=negada membro_aal2_le=true membro_aal1_le=0
--   estranho_le=0 escrita_membro=negada: ...

do $$
declare
  v_casa uuid; v_user uuid; v_proj uuid; v_item uuid; v_com uuid; v_sem uuid;
  padrao boolean; escolheu boolean; sem_preco text; le_aal2 boolean; n_aal1 int; n_estranho int; escrita text;
begin
  select casa_id, user_id into v_casa, v_user from public.casa_membros limit 1;
  insert into public.projetos (casa_id, nome, tipo) values (v_casa, 'Teste escolhidos', 'obra') returning id into v_proj;
  insert into public.projeto_itens (casa_id, projeto_id, nome) values (v_casa, v_proj, 'Piso') returning id into v_item;
  insert into public.projeto_item_links (casa_id, item_id, titulo, url, preco) values (v_casa, v_item, 'Piso A', 'https://loja.exemplo/a', 89.90) returning id into v_com;
  insert into public.projeto_item_links (casa_id, item_id, titulo, url) values (v_casa, v_item, 'Piso B', 'https://loja.exemplo/b') returning id into v_sem;

  select escolhido into padrao from public.projeto_item_links where id = v_com;
  update public.projeto_item_links set escolhido = true where id = v_com;
  select escolhido into escolheu from public.projeto_item_links where id = v_com;
  begin
    update public.projeto_item_links set escolhido = true where id = v_sem;
    sem_preco := 'PERMITIDA (ruim)';
  exception when check_violation then sem_preco := 'negada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select escolhido into le_aal2 from public.projeto_item_links where id = v_com;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n_aal1 from public.projeto_item_links where id = v_com;
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.projeto_item_links where id = v_com;
  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin
    update public.projeto_item_links set escolhido = false where id = v_com;
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada: ' || sqlerrm;
  end;
  execute 'reset role';

  raise exception 'RESULTADO padrao_escolhido=% escolher_com_preco=% escolher_sem_preco=% membro_aal2_le=% membro_aal1_le=% estranho_le=% escrita_membro=%', padrao, escolheu, sem_preco, le_aal2, n_aal1, n_estranho, escrita;
end
$$;
