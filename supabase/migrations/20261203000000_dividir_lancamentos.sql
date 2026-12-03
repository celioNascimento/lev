-- Lev: dividir um lançamento em várias categorias (PR 2 de docs/passagem-categorias-renda-e-divisao.md).
-- Ex.: uma entrada de R$ 4.775,45 vira "Salário" R$ 3.000,00 + "13º salário" R$ 1.775,45. O total do lançamento não muda.
--  - divisoes_transacao: as partes de cada divisão. Cada linha é OU de UM lançamento (transacao_id) OU de uma compra parcelada
--    inteira (chave_parcela: descrição sem o "n/m" + total de parcelas + conta; vale para as parcelas já lidas e as futuras).
--    `valor` é o valor da parte e `base` o total do lançamento quando foi dividido: nas outras parcelas a parte vale
--    valor x total / base (a última completa o centavo que faltar). A soma das partes de uma divisão = base.
--  - dividir_lancamento: grava a divisão inteira de uma vez (tudo ou nada), com prévia (p_executar = false não grava nada).
--    Só o servidor chama (como mover_conta_de_espaco), depois de conferir com o login da pessoa que o lançamento é dela.
--  - mover_conta_de_espaco: passa a levar as divisões junto com a conta. Só muda isso; o restante é o da migration 20261202233924.
-- Só acrescenta (tabela, função) e recria a função de mover. Nenhum dado existente é apagado nem reescrito.

create table public.divisoes_transacao (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  transacao_id uuid references public.transacoes_bancarias (id) on delete cascade,
  chave_parcela text check (chave_parcela is null or length(btrim(chave_parcela)) between 3 and 200),
  ordem smallint not null check (ordem between 1 and 10),
  grupo text not null check (length(btrim(grupo)) between 1 and 40),
  sub text check (sub is null or length(btrim(sub)) between 1 and 40),
  natureza text not null check (natureza in ('gasto', 'renda')),
  valor numeric(14, 2) not null check (valor > 0),
  base numeric(14, 2) not null check (base > 0),
  criada_em timestamptz not null default now(),
  check ((transacao_id is not null) <> (chave_parcela is not null)),
  check (valor <= base)
);

create unique index divisoes_transacao_ordem_unica on public.divisoes_transacao (transacao_id, ordem) where transacao_id is not null;
create unique index divisoes_chave_ordem_unica on public.divisoes_transacao (casa_id, chave_parcela, ordem) where chave_parcela is not null;
create index divisoes_transacao_casa_id_idx on public.divisoes_transacao (casa_id);

alter table public.divisoes_transacao enable row level security;
revoke all on public.divisoes_transacao from anon, authenticated;
grant select on public.divisoes_transacao to authenticated;
create policy divisoes_transacao_ver_da_minha_casa on public.divisoes_transacao
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

create or replace function public.dividir_lancamento(p_transacao uuid, p_partes jsonb, p_chave text default null, p_executar boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_casa uuid;
  v_valor numeric;
  v_conta uuid;
  v_conta_tipo text;
  v_categoria text;
  v_total numeric;
  v_n int;
  v_soma numeric := 0;
  v_naturezas int;
  v_natureza text;
  v_item jsonb;
  v_ordem int := 0;
  v_grupo text;
  v_sub text;
  v_parte numeric;
begin
  select t.casa_id, t.valor, t.conta_id, c.tipo, t.categoria
    into v_casa, v_valor, v_conta, v_conta_tipo, v_categoria
    from public.transacoes_bancarias t
    join public.contas_bancarias c on c.id = t.conta_id
   where t.id = p_transacao;
  if v_casa is null then
    raise exception 'LEV: Lançamento não encontrado.';
  end if;
  v_total := abs(v_valor);

  if p_partes is null or jsonb_typeof(p_partes) <> 'array' then
    raise exception 'LEV: Informe as partes da divisão.';
  end if;
  v_n := jsonb_array_length(p_partes);
  if v_n < 2 or v_n > 10 then
    raise exception 'LEV: Divida em 2 a 10 partes.';
  end if;

  select count(distinct e ->> 'natureza'), min(e ->> 'natureza') into v_naturezas, v_natureza from jsonb_array_elements(p_partes) e;
  if v_naturezas <> 1 or v_natureza not in ('gasto', 'renda') then
    raise exception 'LEV: Todas as partes precisam ser da mesma natureza (gasto ou renda).';
  end if;
  if v_natureza = 'renda' and not (v_conta_tipo = 'BANK' and v_valor > 0) then
    raise exception 'LEV: Só uma entrada em conta pode ser dividida em categorias de renda.';
  end if;
  if v_natureza = 'gasto' and not ((v_conta_tipo = 'BANK' and v_valor < 0) or (v_conta_tipo = 'CREDIT' and v_valor > 0)) then
    raise exception 'LEV: Só um gasto pode ser dividido em categorias de gasto.';
  end if;
  if v_categoria in ('Credit card payment', 'Same person transfer') and v_natureza = 'gasto' then
    raise exception 'LEV: Pagamento de fatura e transferência entre contas suas não se dividem.';
  end if;
  if exists (select 1 from public.transferencias_internas ti where ti.transacao_id = p_transacao or ti.contrapartida_id = p_transacao) then
    raise exception 'LEV: Este lançamento está marcado como dinheiro entre contas suas e não se divide.';
  end if;
  if p_chave is not null and (length(btrim(p_chave)) not between 3 and 200 or p_chave not like '%|' || v_conta::text) then
    raise exception 'LEV: Compra parcelada não reconhecida.';
  end if;

  for v_item in select * from jsonb_array_elements(p_partes) loop
    v_grupo := btrim(coalesce(v_item ->> 'grupo', ''));
    v_sub := nullif(btrim(coalesce(v_item ->> 'sub', '')), '');
    if length(v_grupo) not between 1 and 40 then
      raise exception 'LEV: Escolha a categoria de cada parte.';
    end if;
    if v_sub is not null and length(v_sub) > 40 then
      raise exception 'LEV: Subcategoria muito longa.';
    end if;
    begin
      v_parte := round((v_item ->> 'valor')::numeric, 2);
    exception when others then
      raise exception 'LEV: Valor de parte inválido.';
    end;
    if v_parte is null or v_parte <= 0 then
      raise exception 'LEV: O valor de cada parte precisa ser maior que zero.';
    end if;
    v_soma := v_soma + v_parte;
  end loop;
  if v_soma <> round(v_total, 2) then
    raise exception 'LEV: A soma das partes (%) precisa ser igual ao valor do lançamento (%).', v_soma, round(v_total, 2);
  end if;

  if p_executar then
    delete from public.divisoes_transacao where transacao_id = p_transacao;
    if p_chave is not null then
      delete from public.divisoes_transacao where casa_id = v_casa and chave_parcela = p_chave;
    end if;
    for v_item in select * from jsonb_array_elements(p_partes) loop
      v_ordem := v_ordem + 1;
      insert into public.divisoes_transacao (casa_id, transacao_id, chave_parcela, ordem, grupo, sub, natureza, valor, base)
      values (
        v_casa,
        case when p_chave is null then p_transacao end,
        p_chave,
        v_ordem,
        btrim(v_item ->> 'grupo'),
        nullif(btrim(coalesce(v_item ->> 'sub', '')), ''),
        v_natureza,
        round((v_item ->> 'valor')::numeric, 2),
        round(v_total, 2)
      );
    end loop;
  end if;

  return jsonb_build_object('executado', p_executar, 'partes', v_n, 'total', round(v_total, 2), 'para_todas_as_parcelas', p_chave is not null);
end;
$$;

revoke all on function public.dividir_lancamento(uuid, jsonb, text, boolean) from public, anon, authenticated;

create or replace function public.mover_conta_de_espaco(p_conta uuid, p_destino uuid, p_executar boolean default false)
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
     and not exists (select 1 from public.regras_categoria d where d.casa_id = p_destino and d.trecho = r.trecho and d.natureza = r.natureza);

  select count(*) into v_categorias
    from public.categorias_usuario c
   where c.casa_id = v_origem
     and not exists (select 1 from public.categorias_usuario d where d.casa_id = p_destino and d.nome = c.nome);

  select v_categorias + count(*) into v_categorias
    from public.categorias_renda_usuario c
   where c.casa_id = v_origem
     and not exists (select 1 from public.categorias_renda_usuario d where d.casa_id = p_destino and d.nome = c.nome);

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
    insert into public.categorias_renda_usuario (casa_id, nome)
      select p_destino, c.nome from public.categorias_renda_usuario c where c.casa_id = v_origem
      on conflict do nothing;
    insert into public.regras_categoria (casa_id, grupo, sub, trecho, natureza)
      select p_destino, r.grupo, r.sub, r.trecho, r.natureza from public.regras_categoria r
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
    -- Divisões em várias categorias: a de cada movimentação e a de compra parcelada (a chave termina com o id da conta) vão junto.
    update public.divisoes_transacao set casa_id = p_destino
     where transacao_id in (select id from public.transacoes_bancarias where conta_id = p_conta)
        or (casa_id = v_origem and chave_parcela like '%|' || p_conta::text);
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
