-- Lev: mover um projeto entre os espaços (família <-> pessoal). Passo 2, parte 4, etapa M2 de docs/passagem-familia.md.
-- Uma função só, com dois modos: p_executar = false só CONTA o que mudaria (prévia); true faz a mudança, tudo ou nada.
-- Chamada apenas pelo servidor (cliente de serviço), depois de conferir que a pessoa é membro dos dois espaços.
--
-- O que acompanha o projeto: itens, previsto por mês, notas do mês e links dos itens (com os links escolhidos).
-- O que se desfaz: os gastos reais ligados ao projeto (compras marcadas como "do projeto"). As compras ficam nas contas do
-- espaço de origem e a marca só vale dentro de um espaço; por isso a pessoa vê o aviso e a prévia antes de confirmar.
-- Mensagens de erro começam com "LEV:" e já vêm em português para mostrar.

create function public.mover_projeto_de_espaco(p_projeto uuid, p_destino uuid, p_executar boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_origem uuid;
  v_itens int;
  v_previstos int;
  v_notas int;
  v_links int;
  v_gastos int;
begin
  select p.casa_id into v_origem from public.projetos p where p.id = p_projeto;
  if v_origem is null then
    raise exception 'LEV: Projeto não encontrado.';
  end if;
  if not exists (select 1 from public.casas where id = p_destino) then
    raise exception 'LEV: Espaço de destino não encontrado.';
  end if;
  if v_origem = p_destino then
    raise exception 'LEV: Este projeto já está neste espaço.';
  end if;

  select count(*) into v_itens from public.projeto_itens where projeto_id = p_projeto;

  select count(*) into v_previstos
    from public.projeto_previsto pp
   where pp.item_id in (select id from public.projeto_itens where projeto_id = p_projeto);

  select count(*) into v_notas from public.projeto_notas_mes where projeto_id = p_projeto;

  select count(*) into v_links
    from public.projeto_item_links l
   where l.item_id in (select id from public.projeto_itens where projeto_id = p_projeto);

  select count(*) into v_gastos from public.projeto_gastos where projeto_id = p_projeto;

  if p_executar then
    -- As compras ficam no espaço de origem: a marca de gasto deixa de fazer sentido no destino.
    delete from public.projeto_gastos where projeto_id = p_projeto;

    -- Do que depende dos itens para o que depende só do projeto; por último o próprio projeto.
    update public.projeto_item_links set casa_id = p_destino
     where item_id in (select id from public.projeto_itens where projeto_id = p_projeto);
    update public.projeto_previsto set casa_id = p_destino
     where item_id in (select id from public.projeto_itens where projeto_id = p_projeto);
    update public.projeto_notas_mes set casa_id = p_destino where projeto_id = p_projeto;
    update public.projeto_itens set casa_id = p_destino where projeto_id = p_projeto;
    update public.projetos set casa_id = p_destino where id = p_projeto;
  end if;

  return jsonb_build_object(
    'executado', p_executar,
    'itens', v_itens,
    'previstos', v_previstos,
    'notas', v_notas,
    'links', v_links,
    'gastos_desfeitos', v_gastos
  );
end;
$$;

revoke all on function public.mover_projeto_de_espaco(uuid, uuid, boolean) from public, anon, authenticated;
