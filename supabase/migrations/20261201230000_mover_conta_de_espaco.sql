-- Lev: mover uma conta ou cartão entre os espaços (família <-> pessoal). Passo 2, parte 4 de docs/passagem-familia.md.
-- Uma função só, com dois modos: p_executar = false só CONTA o que mudaria (prévia); true faz a mudança, tudo ou nada.
-- Chamada apenas pelo servidor (cliente de serviço), depois de conferir que a pessoa é membro dos dois espaços.
--
-- O que acompanha a conta: movimentações, faturas, datas do cartão, importações, observações, ajustes de caixa,
-- compras colocadas à mão em outra fatura, correções de categoria por compra e marcas de transferência interna.
-- O que se desfaz (porque pertence a um espaço só): tags das compras, gasto de projeto, e o cartão informado num pagamento
-- de fatura quando o cartão ficaria em outro espaço. As categorias e regras por nome do espaço de origem são COPIADAS
-- para o destino (sem tirar da origem). Mensagens de erro começam com "LEV:" e já vêm em português para mostrar.

create function public.mover_conta_de_espaco(p_conta uuid, p_destino uuid, p_executar boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_origem uuid;
  v_movimentacoes int;
  v_tags int;
  v_gastos int;
  v_pagamentos int;
  v_regras int;
  v_categorias int;
begin
  select c.casa_id into v_origem from public.contas_bancarias c where c.id = p_conta;
  if v_origem is null then
    raise exception 'LEV: Conta não encontrada.';
  end if;
  if not exists (select 1 from public.casas where id = p_destino) then
    raise exception 'LEV: Espaço de destino não encontrado.';
  end if;
  if v_origem = p_destino then
    raise exception 'LEV: Esta conta já está neste espaço.';
  end if;

  -- Saque ligado a outra conta (ex.: a entrada no Dinheiro): separar quebraria a conta. Mova as duas juntas ou desfaça a marca.
  if exists (
    select 1
      from public.transferencias_internas ti
      join public.transacoes_bancarias a on a.id = ti.transacao_id
      join public.transacoes_bancarias b on b.id = ti.contrapartida_id
     where (a.conta_id = p_conta) <> (b.conta_id = p_conta)
  ) then
    raise exception 'LEV: Esta conta tem um saque ligado a outra conta (ex.: Dinheiro). Desfaça a marca do saque antes de mover.';
  end if;

  select count(*) into v_movimentacoes from public.transacoes_bancarias where conta_id = p_conta;

  select count(*) into v_tags
    from public.tag_transacao tt join public.transacoes_bancarias t on t.id = tt.transacao_id
   where t.conta_id = p_conta;

  select count(*) into v_gastos
    from public.projeto_gastos g
   where g.casa_id = v_origem
     and (g.transacao_id in (select id from public.transacoes_bancarias where conta_id = p_conta)
          or g.chave_parcela like '%|' || p_conta::text);

  -- Pagamento de fatura que aponta um cartão: some a ligação quando cartão e pagamento ficariam em espaços diferentes.
  select count(*) into v_pagamentos
    from public.ajustes_caixa a
    join public.transacoes_bancarias t on t.id = a.transacao_id
    left join public.contas_bancarias cartao on cartao.id = a.conta_id
   where a.conta_id is not null
     and ((t.conta_id = p_conta and a.conta_id <> p_conta and cartao.casa_id <> p_destino)
       or (a.conta_id = p_conta and t.conta_id <> p_conta and (select c2.casa_id from public.contas_bancarias c2 where c2.id = t.conta_id) <> p_destino));

  select count(*) into v_regras
    from public.regras_categoria r
   where r.casa_id = v_origem and r.transacao_id is null
     and not exists (select 1 from public.regras_categoria d where d.casa_id = p_destino and d.trecho = r.trecho);

  select count(*) into v_categorias
    from public.categorias_usuario c
   where c.casa_id = v_origem
     and not exists (select 1 from public.categorias_usuario d where d.casa_id = p_destino and d.nome = c.nome);

  if p_executar then
    delete from public.tag_transacao
     where transacao_id in (select id from public.transacoes_bancarias where conta_id = p_conta);

    delete from public.projeto_gastos g
     where g.casa_id = v_origem
       and (g.transacao_id in (select id from public.transacoes_bancarias where conta_id = p_conta)
            or g.chave_parcela like '%|' || p_conta::text);

    update public.ajustes_caixa a set conta_id = null
     where a.conta_id is not null
       and a.id in (
         select a2.id
           from public.ajustes_caixa a2
           join public.transacoes_bancarias t on t.id = a2.transacao_id
           left join public.contas_bancarias cartao on cartao.id = a2.conta_id
          where (t.conta_id = p_conta and a2.conta_id <> p_conta and cartao.casa_id <> p_destino)
             or (a2.conta_id = p_conta and t.conta_id <> p_conta and (select c2.casa_id from public.contas_bancarias c2 where c2.id = t.conta_id) <> p_destino)
       );

    -- Categorias e regras por nome: copiadas, a origem continua com as dela.
    insert into public.categorias_usuario (casa_id, nome)
      select p_destino, c.nome from public.categorias_usuario c where c.casa_id = v_origem
      on conflict do nothing;
    insert into public.regras_categoria (casa_id, grupo, sub, trecho)
      select p_destino, r.grupo, r.sub, r.trecho from public.regras_categoria r
       where r.casa_id = v_origem and r.transacao_id is null and r.trecho is not null
      on conflict do nothing;

    -- Do que depende das movimentações para o que depende só da conta; por último a própria conta.
    update public.notas_transacao set casa_id = p_destino
     where transacao_id in (select id from public.transacoes_bancarias where conta_id = p_conta);
    update public.compras_fatura set casa_id = p_destino
     where transacao_id in (select id from public.transacoes_bancarias where conta_id = p_conta);
    update public.ajustes_caixa set casa_id = p_destino
     where transacao_id in (select id from public.transacoes_bancarias where conta_id = p_conta);
    update public.regras_categoria set casa_id = p_destino
     where transacao_id in (select id from public.transacoes_bancarias where conta_id = p_conta);
    update public.transferencias_internas set casa_id = p_destino
     where transacao_id in (select id from public.transacoes_bancarias where conta_id = p_conta);
    update public.transacoes_bancarias set casa_id = p_destino where conta_id = p_conta;
    update public.faturas_cartao set casa_id = p_destino where conta_id = p_conta;
    update public.faturas_mes set casa_id = p_destino where conta_id = p_conta;
    update public.faturas_pagas set casa_id = p_destino where conta_id = p_conta;
    update public.config_cartao_conta set casa_id = p_destino where conta_id = p_conta;
    update public.importacoes set casa_id = p_destino where conta_id = p_conta;
    update public.contas_bancarias set casa_id = p_destino where id = p_conta;
  end if;

  return jsonb_build_object(
    'executado', p_executar,
    'movimentacoes', v_movimentacoes,
    'tags_desfeitas', v_tags,
    'gastos_projeto_desfeitos', v_gastos,
    'pagamentos_desligados', v_pagamentos,
    'regras_copiadas', v_regras,
    'categorias_copiadas', v_categorias
  );
end;
$$;

revoke all on function public.mover_conta_de_espaco(uuid, uuid, boolean) from public, anon, authenticated;
