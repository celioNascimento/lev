-- Teste de acesso (RLS) e regras do custo no compromisso: tabela quadro_compromisso_custos.
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois da migration 20261213020931_quadro_compromisso_custos.
-- Insere dados falsos e termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   adulto_aal2=1 adulto_aal1=0 anon=0 escrita_authenticated=negada valor_negativo=negado categoria_vazia=negada
--   segundo_custo_mesmo_compromisso=negado apagar_compromisso_leva_custo=0 filho=0

do $$
declare
  v_casa uuid; v_adulto uuid; v_comp uuid; v_comp2 uuid; v_filho uuid;
  n_aal2 int; n_aal1 int; n_anon int; n_filho int; escrita text; valor_negativo text; categoria_vazia text; segundo text; n_apagado int;
begin
  select m.casa_id, m.user_id into v_casa, v_adulto from public.casa_membros m join public.casas c on c.id = m.casa_id and c.tipo = 'familia' where m.papel = 'adulto' limit 1;
  select m.user_id into v_filho from public.casa_membros m where m.casa_id = v_casa and m.papel = 'filho' limit 1;

  insert into public.quadro_compromissos (casa_id, titulo, dia, criado_por) values (v_casa, 'Teste custo', current_date, v_adulto) returning id into v_comp;
  insert into public.quadro_compromisso_custos (compromisso_id, casa_id, valor, categoria) values (v_comp, v_casa, 150.50, 'Lazer');

  begin
    insert into public.quadro_compromisso_custos (compromisso_id, casa_id, valor, categoria) values (v_comp, v_casa, 10, 'Lazer');
    segundo := 'PERMITIDO (ruim)';
  exception when unique_violation then segundo := 'negado';
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  select count(*) into n_aal2 from public.quadro_compromisso_custos where compromisso_id = v_comp;
  begin
    insert into public.quadro_compromisso_custos (compromisso_id, casa_id, valor, categoria) values (v_comp, v_casa, 1, 'Lazer');
    escrita := 'PERMITIDA (ruim)';
  exception when insufficient_privilege then escrita := 'negada';
  end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_adulto, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
  select count(*) into n_aal1 from public.quadro_compromisso_custos where compromisso_id = v_comp;
  reset role;

  if v_filho is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', v_filho, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    set local role authenticated;
    select count(*) into n_filho from public.quadro_compromisso_custos where compromisso_id = v_comp;
    reset role;
  else
    n_filho := 0;
  end if;

  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  begin
    select count(*) into n_anon from public.quadro_compromisso_custos;
  exception when insufficient_privilege then n_anon := 0;
  end;
  reset role;

  insert into public.quadro_compromissos (casa_id, titulo, dia, criado_por) values (v_casa, 'Teste custo 2', current_date, v_adulto) returning id into v_comp2;
  begin
    insert into public.quadro_compromisso_custos (compromisso_id, casa_id, valor, categoria) values (v_comp2, v_casa, -5, 'Lazer');
    valor_negativo := 'PERMITIDO (ruim)';
  exception when check_violation then valor_negativo := 'negado';
  end;
  begin
    insert into public.quadro_compromisso_custos (compromisso_id, casa_id, valor, categoria) values (v_comp2, v_casa, 5, '');
    categoria_vazia := 'PERMITIDA (ruim)';
  exception when check_violation then categoria_vazia := 'negada';
  end;

  delete from public.quadro_compromissos where id = v_comp;
  select count(*) into n_apagado from public.quadro_compromisso_custos where compromisso_id = v_comp;

  raise exception 'RESULTADO adulto_aal2=% adulto_aal1=% anon=% escrita_authenticated=% valor_negativo=% categoria_vazia=% segundo_custo_mesmo_compromisso=% apagar_compromisso_leva_custo=% filho=% (erro proposital: desfaz tudo)',
    n_aal2, n_aal1, n_anon, escrita, valor_negativo, categoria_vazia, segundo, n_apagado, n_filho;
end $$;
