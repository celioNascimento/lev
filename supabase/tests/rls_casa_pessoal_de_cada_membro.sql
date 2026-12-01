-- Teste da casa pessoal automática. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261201220000.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   todo_membro_tem_pessoal(esperado 0 sem)=0 pessoal_so_do_dono(esperado 0 fora)=0 uma_pessoal_por_pessoa(esperado 0 repetidas)=0
--   novo_membro_ganha_pessoal=1 pessoal_nasce_vazia(esperado 0)=0 repetir_nao_duplica=1 pessoal_do_novo_so_dele=negada
--   novo_ve_so_a_sua(esperado 1)=1 novo_ve_familia(esperado 1)=1 estranho_ve(esperado 0)=0 funcao_fechada=negada

do $$
declare
  v_familia uuid; v_novo uuid := gen_random_uuid(); v_estranho uuid := gen_random_uuid();
  sem int; fora int; repetidas int; ganhou int; vazia int; dup int; alheio text;
  n_pessoal int; n_familia int; n_estranho int; fechada text; v_pessoal_novo uuid;
begin
  select c.id into v_familia from public.casas c where c.tipo = 'familia' limit 1;

  -- Quem já era membro da família (hoje) tem de ter a sua pessoal.
  select count(*) into sem
    from public.casa_membros m join public.casas c on c.id = m.casa_id
   where c.tipo = 'familia'
     and not exists (select 1 from public.casas p where p.tipo = 'pessoal' and p.dono_id = m.user_id);
  -- Toda casa pessoal tem como membro só o próprio dono.
  select count(*) into fora
    from public.casa_membros m join public.casas c on c.id = m.casa_id
   where c.tipo = 'pessoal' and c.dono_id <> m.user_id;
  select count(*) into repetidas from (select dono_id from public.casas where tipo = 'pessoal' group by dono_id having count(*) > 1) r;

  -- Pessoa nova entrando na família: ganha a pessoal sozinha.
  insert into auth.users (id, aud, role, email) values (v_novo, 'authenticated', 'authenticated', 'teste-pessoal-novo@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_estranho, 'authenticated', 'authenticated', 'teste-pessoal-estranho@example.invalid');
  insert into public.casa_membros (casa_id, user_id) values (v_familia, v_novo);
  select count(*) into ganhou from public.casas where tipo = 'pessoal' and dono_id = v_novo;
  select id into v_pessoal_novo from public.casas where tipo = 'pessoal' and dono_id = v_novo;
  select count(*) into vazia from public.projetos where casa_id = v_pessoal_novo;

  -- Repetir não duplica.
  perform public.criar_casa_pessoal(v_novo);
  select count(*) into dup from public.casas where tipo = 'pessoal' and dono_id = v_novo;

  -- Ninguém mais entra na pessoal do novo.
  begin
    insert into public.casa_membros (casa_id, user_id) values (v_pessoal_novo, v_estranho);
    alheio := 'PERMITIDA (ruim)';
  exception when check_violation then alheio := 'negada';
  end;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_novo, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_pessoal from public.casas where id = v_pessoal_novo;
  select count(*) into n_familia from public.casas where id = v_familia;
  perform set_config('request.jwt.claims', json_build_object('sub', v_estranho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into n_estranho from public.casas where id in (v_pessoal_novo, v_familia);
  -- Pelo navegador ninguém chama a função que cria casas.
  begin
    perform public.criar_casa_pessoal(v_estranho);
    fechada := 'PERMITIDA (ruim)';
  exception when others then fechada := 'negada';
  end;
  execute 'reset role';

  raise exception 'RESULTADO todo_membro_tem_pessoal(esperado 0 sem)=% pessoal_so_do_dono(esperado 0 fora)=% uma_pessoal_por_pessoa(esperado 0 repetidas)=% novo_membro_ganha_pessoal=% pessoal_nasce_vazia(esperado 0)=% repetir_nao_duplica=% pessoal_do_novo_so_dele=% novo_ve_so_a_sua(esperado 1)=% novo_ve_familia(esperado 1)=% estranho_ve(esperado 0)=% funcao_fechada=%',
    sem, fora, repetidas, ganhou, vazia, dup, alheio, n_pessoal, n_familia, n_estranho, fechada;
end
$$;
