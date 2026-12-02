-- Lev: categorias de renda (PR 1 de docs/passagem-categorias-renda-e-divisao.md).
-- (1) `natureza` em regras_categoria: 'gasto' (padrão; as regras que já existem continuam assim) ou 'renda'.
--     O índice único por trecho passa a incluir a natureza: o mesmo estabelecimento pode ter uma regra de gasto e outra de renda.
--     O índice único por compra (transacao_id) continua como está (uma compra é gasto OU entrada).
-- (2) categorias_renda_usuario: as categorias de renda criadas pela pessoa, mesmo sem nenhuma entrada ainda.
-- (3) mover_conta_de_espaco passa a copiar a natureza das regras e as categorias de renda (senão uma regra de renda por
--     nome viraria regra de gasto no destino). Só muda isso; o restante da função é o mesmo da migration 20261201230000.
-- Só acrescenta: coluna com valor padrão, índice trocado e tabela nova. Nenhum dado é apagado nem reescrito.

alter table public.regras_categoria
  add column if not exists natureza text not null default 'gasto' check (natureza in ('gasto', 'renda'));

drop index if exists public.regras_categoria_trecho_unico;
create unique index regras_categoria_trecho_unico on public.regras_categoria (casa_id, trecho, natureza) where trecho is not null;

create table public.categorias_renda_usuario (
  casa_id uuid not null references public.casas (id) on delete cascade,
  nome text not null check (length(btrim(nome)) between 1 and 40),
  criada_em timestamptz not null default now(),
  primary key (casa_id, nome)
);

alter table public.categorias_renda_usuario enable row level security;
revoke all on public.categorias_renda_usuario from anon, authenticated;
grant select on public.categorias_renda_usuario to authenticated;
create policy categorias_renda_usuario_ver_da_minha_casa on public.categorias_renda_usuario
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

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
