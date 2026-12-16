-- Teste de acesso (RLS) e regras do "para quem" e dos avisos entre adultos: coluna quadro_compromissos.para_quem e tabela muse_avisos.
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261216140000_muse_avisos_adultos.
-- Precisa de uma família com DOIS adultos (o Célio e a Giselle). Se houver um filho na família, testa também que ele não enxerga.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   criador_ve=1 para_quem_ve=1 filho_ve=0 (ou sem_filho) para_quem_com_todos=negado para_quem_sem_so_adultos=negado antigos_com_para_quem=0
--   adulto_aal2=0 anon=0 escrita_authenticated=negada duplicado=negado versao_zero=negada tipo_etapa2=negado
--   cancelado_sem_titulo=negado criado_com_titulo=negado validade_ruim=negada entregue_antes=negada
--   apagar_compromisso_mantem_aviso=2 compromisso_id_nulo=2

do $$
declare
  v_casa uuid; v_criador uuid; v_dest uuid; v_filho uuid; v_comp uuid;
  v_a1 uuid; v_a2 uuid;
  criador_ve int; para_quem_ve int; filho_ve text; para_quem_com_todos text; para_quem_sem_so_adultos text; antigos int;
  n_adulto int; n_anon int; escrita text; duplicado text; versao_zero text; tipo_etapa2 text; cancelado_sem_titulo text; criado_com_titulo text;
  validade_ruim text; entregue_antes text; n_mantem int; n_nulo int;
begin
  select m.casa_id, m.user_id into v_casa, v_criador from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;
  select m.user_id into v_dest from public.casa_membros m where m.casa_id = v_casa and m.papel = 'adulto' and m.user_id <> v_criador limit 1;
  select m.user_id into v_filho from public.casa_membros m where m.casa_id = v_casa and m.papel = 'filho' limit 1;
  if v_dest is null then raise exception 'Precisa de uma família com dois adultos.'; end if;

  -- Compromisso do Célio para a Giselle: só adultos, não é para todos, e só ela é convidada (o criador não é convidado).
  insert into public.quadro_compromissos (casa_id, titulo, dia, so_adultos, para_todos, criado_por, para_quem)
  values (v_casa, 'Dentista (teste)', current_date + 25, true, false, v_criador, v_dest) returning id into v_comp;
  insert into public.quadro_convites (casa_id, compromisso_id, user_id) values (v_casa, v_comp, v_dest);

  -- Quem criou continua enxergando sem convite; quem é o "para quem" enxerga pelo convite; filho não enxerga ("só adultos").
  perform set_config('request.jwt.claims', json_build_object('sub', v_criador, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  select count(*) into criador_ve from public.quadro_compromissos where id = v_comp;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_dest, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  select count(*) into para_quem_ve from public.quadro_compromissos where id = v_comp;
  reset role;
  if v_filho is null then
    filho_ve := 'sem_filho';
  else
    perform set_config('request.jwt.claims', json_build_object('sub', v_filho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    set local role authenticated;
    select count(*)::text into filho_ve from public.quadro_compromissos where id = v_comp;
    reset role;
  end if;

  -- A regra da coluna nova.
  begin
    insert into public.quadro_compromissos (casa_id, titulo, dia, so_adultos, para_todos, para_quem) values (v_casa, 'x', current_date, true, true, v_dest);
    para_quem_com_todos := 'PERMITIDO (ruim)';
  exception when check_violation then para_quem_com_todos := 'negado';
  end;
  begin
    insert into public.quadro_compromissos (casa_id, titulo, dia, so_adultos, para_todos, para_quem) values (v_casa, 'x', current_date, false, false, v_dest);
    para_quem_sem_so_adultos := 'PERMITIDO (ruim)';
  exception when check_violation then para_quem_sem_so_adultos := 'negado';
  end;
  -- Os compromissos que já existiam continuam sem "para quem".
  select count(*) into antigos from public.quadro_compromissos where para_quem is not null and id <> v_comp;

  -- muse_avisos: dois avisos de verdade (um criado e um cancelado com o mínimo).
  insert into public.muse_avisos (user_id, casa_id, compromisso_id, tipo, versao, expira_em) values (v_dest, v_casa, v_comp, 'criado', 1, now() + interval '7 days') returning id into v_a1;
  insert into public.muse_avisos (user_id, casa_id, compromisso_id, tipo, versao, expira_em, titulo, dia, hora_inicio) values (v_dest, v_casa, v_comp, 'cancelado', 2, now() + interval '7 days', 'Dentista (teste)', current_date + 25, '14:00') returning id into v_a2;

  -- Adulto da casa, com segundo fator, não enxerga nem grava: a tabela não tem política e o acesso está revogado.
  perform set_config('request.jwt.claims', json_build_object('sub', v_dest, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  begin
    select count(*) into n_adulto from public.muse_avisos;
  exception when insufficient_privilege then n_adulto := 0;
  end;
  begin
    insert into public.muse_avisos (user_id, casa_id, compromisso_id, tipo, versao, expira_em) values (v_dest, v_casa, v_comp, 'criado', 9, now() + interval '1 hour');
    escrita := 'PERMITIDA (ruim)';
  exception when insufficient_privilege then escrita := 'negada';
  end;
  reset role;

  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  begin
    select count(*) into n_anon from public.muse_avisos;
  exception when insufficient_privilege then n_anon := 0;
  end;
  reset role;

  -- As regras da tabela.
  begin
    insert into public.muse_avisos (user_id, casa_id, compromisso_id, tipo, versao, expira_em) values (v_dest, v_casa, v_comp, 'criado', 1, now() + interval '1 hour');
    duplicado := 'PERMITIDO (ruim)';
  exception when unique_violation then duplicado := 'negado';
  end;
  begin
    insert into public.muse_avisos (user_id, casa_id, compromisso_id, tipo, versao, expira_em) values (v_dest, v_casa, v_comp, 'alterado', 0, now() + interval '1 hour');
    versao_zero := 'PERMITIDA (ruim)';
  exception when check_violation then versao_zero := 'negada';
  end;
  begin
    insert into public.muse_avisos (user_id, casa_id, compromisso_id, tipo, versao, expira_em) values (v_dest, v_casa, v_comp, 'sem_resposta', 3, now() + interval '1 hour');
    tipo_etapa2 := 'PERMITIDO (ruim)';
  exception when check_violation then tipo_etapa2 := 'negado';
  end;
  begin
    insert into public.muse_avisos (user_id, casa_id, compromisso_id, tipo, versao, expira_em) values (v_dest, v_casa, v_comp, 'cancelado', 4, now() + interval '1 hour');
    cancelado_sem_titulo := 'PERMITIDO (ruim)';
  exception when check_violation then cancelado_sem_titulo := 'negado';
  end;
  begin
    insert into public.muse_avisos (user_id, casa_id, compromisso_id, tipo, versao, expira_em, titulo, dia) values (v_dest, v_casa, v_comp, 'criado', 5, now() + interval '1 hour', 'Nao pode', current_date);
    criado_com_titulo := 'PERMITIDO (ruim)';
  exception when check_violation then criado_com_titulo := 'negado';
  end;
  begin
    insert into public.muse_avisos (user_id, casa_id, compromisso_id, tipo, versao, criado_em, expira_em) values (v_dest, v_casa, v_comp, 'criado', 6, now(), now() - interval '1 hour');
    validade_ruim := 'PERMITIDA (ruim)';
  exception when check_violation then validade_ruim := 'negada';
  end;
  begin
    insert into public.muse_avisos (user_id, casa_id, compromisso_id, tipo, versao, criado_em, expira_em, entregue_em) values (v_dest, v_casa, v_comp, 'criado', 7, now(), now() + interval '1 hour', now() - interval '1 day');
    entregue_antes := 'PERMITIDA (ruim)';
  exception when check_violation then entregue_antes := 'negada';
  end;

  -- Apagar o compromisso NÃO apaga o aviso: ele continua e só perde a ligação (compromisso_id fica nulo).
  delete from public.quadro_compromissos where id = v_comp;
  select count(*) into n_mantem from public.muse_avisos where id in (v_a1, v_a2);
  select count(*) into n_nulo from public.muse_avisos where id in (v_a1, v_a2) and compromisso_id is null;

  raise exception 'RESULTADO criador_ve=% para_quem_ve=% filho_ve=% para_quem_com_todos=% para_quem_sem_so_adultos=% antigos_com_para_quem=% adulto_aal2=% anon=% escrita_authenticated=% duplicado=% versao_zero=% tipo_etapa2=% cancelado_sem_titulo=% criado_com_titulo=% validade_ruim=% entregue_antes=% apagar_compromisso_mantem_aviso=% compromisso_id_nulo=% (erro proposital: desfaz tudo)',
    criador_ve, para_quem_ve, filho_ve, para_quem_com_todos, para_quem_sem_so_adultos, antigos, n_adulto, n_anon, escrita, duplicado, versao_zero, tipo_etapa2, cancelado_sem_titulo, criado_com_titulo, validade_ruim, entregue_antes, n_mantem, n_nulo;
end $$;
