-- Teste do papel do membro. Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261204190000.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   membros_de_hoje_nao_adultos(esperado 0)=0 filho_sem_pessoal(esperado 0)=0 adulto_com_pessoal=1
--   adulto_ve_casa=1 adulto_ve_projeto=1 adulto_aal1_ve_projeto(esperado 0)=0
--   filho_ve_casa(esperado 0)=0 filho_ve_projeto(esperado 0)=0 quadro_ve_projeto(esperado 0)=0 estranho_ve_projeto(esperado 0)=0
--   filho_sou_da_casa=true quadro_sou_da_casa=true estranho_sou_da_casa=false filho_aal1_sou_da_casa=false
--   filho_papel=filho quadro_papel=quadro estranho_papel_nulo=true
--   filho_casas_do_quadro(esperado 1)=1 estranho_casas_do_quadro(esperado 0)=0
--   filho_membros_do_quadro(esperado 3)=3 filho_membros_da_casa(esperado 0)=0 estranho_membros_do_quadro(esperado 0)=0
--   cofre_so_adultos(esperado 0 nao adultos)=0 papel_invalido=negada filho_na_pessoal=negada escrita_papel_pelo_navegador=negada

do $$
declare
  v_familia uuid; v_pessoal uuid;
  v_adulto uuid := gen_random_uuid(); v_filho uuid := gen_random_uuid(); v_quadro uuid := gen_random_uuid(); v_estranho uuid := gen_random_uuid();
  nao_adultos int; filho_pessoal int; adulto_pessoal int;
  a_casa int; a_proj int; a_aal1 int; f_casa int; f_proj int; q_proj int; e_proj int;
  f_sou boolean; q_sou boolean; e_sou boolean; f_aal1 boolean;
  f_papel text; q_papel text; e_papel text;
  f_cq int; e_cq int; f_mq int; f_md int; e_mq int; cofre_nao_adulto int;
  invalido text; na_pessoal text; escrita text;
begin
  select c.id into v_familia from public.casas c where c.tipo = 'familia' limit 1;

  -- Quem já era membro continua adulto.
  select count(*) into nao_adultos from public.casa_membros where papel <> 'adulto';

  insert into auth.users (id, aud, role, email) values (v_adulto, 'authenticated', 'authenticated', 'teste-papel-adulto@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_filho, 'authenticated', 'authenticated', 'teste-papel-filho@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_quadro, 'authenticated', 'authenticated', 'teste-papel-quadro@example.invalid');
  insert into auth.users (id, aud, role, email) values (v_estranho, 'authenticated', 'authenticated', 'teste-papel-estranho@example.invalid');
  insert into public.casa_membros (casa_id, user_id) values (v_familia, v_adulto);
  insert into public.casa_membros (casa_id, user_id, papel) values (v_familia, v_filho, 'filho');
  insert into public.casa_membros (casa_id, user_id, papel) values (v_familia, v_quadro, 'quadro');

  -- A casa pessoal nasce só para o adulto.
  select count(*) into adulto_pessoal from public.casas where tipo = 'pessoal' and dono_id = v_adulto;
  select count(*) into filho_pessoal from public.casas where tipo = 'pessoal' and dono_id in (v_filho, v_quadro);

  -- Papel inválido e filho na casa pessoal são recusados.
  begin
    insert into public.casa_membros (casa_id, user_id, papel) values (v_familia, v_estranho, 'chefe');
    invalido := 'PERMITIDO (ruim)';
  exception when check_violation then invalido := 'negada';
  end;
  select id into v_pessoal from public.casas where tipo = 'pessoal' and dono_id = v_adulto;
  begin
    update public.casa_membros set papel = 'filho' where casa_id = v_pessoal and user_id = v_adulto;
    na_pessoal := 'PERMITIDA (ruim)';
  exception when check_violation then na_pessoal := 'negada';
  end;

  -- Um projeto da família (tabela de dinheiro/planejamento, protegida por sou_membro_da_casa).
  insert into public.projetos (casa_id, nome, tipo) values (v_familia, 'Teste papel', 'obra');

  execute 'set local role authenticated';

  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into a_casa from public.casas where id = v_familia;
  select count(*) into a_proj from public.projetos where casa_id = v_familia;
  select count(*) into cofre_nao_adulto from public.cofre_membros(v_familia) where user_id in (v_filho, v_quadro);
  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into a_aal1 from public.projetos where casa_id = v_familia;

  perform set_config('request.jwt.claims', json_build_object('sub', v_filho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into f_casa from public.casas where id = v_familia;
  select count(*) into f_proj from public.projetos where casa_id = v_familia;
  select public.sou_da_casa(v_familia) into f_sou;
  select public.meu_papel_na_casa(v_familia) into f_papel;
  select count(*) into f_cq from public.casas_do_quadro();
  select count(*) into f_mq from public.membros_do_quadro(v_familia);
  select count(*) into f_md from public.membros_da_casa(v_familia);
  begin
    update public.casa_membros set papel = 'adulto' where user_id = v_filho;
    escrita := 'PERMITIDA (ruim)';
  exception when others then escrita := 'negada';
  end;
  if escrita = 'negada' then
    -- sem política de escrita, o update não falha: só não atinge nenhuma linha. Conferir que o papel não mudou.
    execute 'reset role';
    if (select papel from public.casa_membros where user_id = v_filho) <> 'filho' then escrita := 'PERMITIDA (ruim)'; end if;
    execute 'set local role authenticated';
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_filho, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select public.sou_da_casa(v_familia) into f_aal1;

  perform set_config('request.jwt.claims', json_build_object('sub', v_quadro, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into q_proj from public.projetos where casa_id = v_familia;
  select public.sou_da_casa(v_familia) into q_sou;
  select public.meu_papel_na_casa(v_familia) into q_papel;

  perform set_config('request.jwt.claims', json_build_object('sub', v_estranho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  select count(*) into e_proj from public.projetos where casa_id = v_familia;
  select public.sou_da_casa(v_familia) into e_sou;
  select public.meu_papel_na_casa(v_familia) into e_papel;
  select count(*) into e_cq from public.casas_do_quadro();
  select count(*) into e_mq from public.membros_do_quadro(v_familia);

  execute 'reset role';

  raise exception 'RESULTADO membros_de_hoje_nao_adultos(esperado 0)=% filho_sem_pessoal(esperado 0)=% adulto_com_pessoal=% adulto_ve_casa=% adulto_ve_projeto=% adulto_aal1_ve_projeto(esperado 0)=% filho_ve_casa(esperado 0)=% filho_ve_projeto(esperado 0)=% quadro_ve_projeto(esperado 0)=% estranho_ve_projeto(esperado 0)=% filho_sou_da_casa=% quadro_sou_da_casa=% estranho_sou_da_casa=% filho_aal1_sou_da_casa=% filho_papel=% quadro_papel=% estranho_papel_nulo=% filho_casas_do_quadro(esperado 1)=% estranho_casas_do_quadro(esperado 0)=% filho_membros_do_quadro(esperado 3 ou mais)=% filho_membros_da_casa(esperado 0)=% estranho_membros_do_quadro(esperado 0)=% cofre_so_adultos(esperado 0 nao adultos)=% papel_invalido=% filho_na_pessoal=% escrita_papel_pelo_navegador=%',
    nao_adultos, filho_pessoal, adulto_pessoal, a_casa, a_proj, a_aal1, f_casa, f_proj, q_proj, e_proj, f_sou, q_sou, e_sou, f_aal1, f_papel, q_papel, (e_papel is null), f_cq, e_cq, f_mq, f_md, e_mq, cofre_nao_adulto, invalido, na_pessoal, escrita;
end
$$;
