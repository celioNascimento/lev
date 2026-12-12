-- Lev: lançamento feito à mão × lançamento do banco que são o MESMO gasto (docs/passagem-conciliacao-manual-banco.md, PR 2).
-- Quando a pessoa confirma "é o mesmo", fica o lançamento do banco e ele herda o que foi escolhido no manual
-- (categoria, observação, tags, projeto, veículo, ajustes de caixa, fatura); o manual é apagado. Tudo ou nada.
--
-- O que muda no banco: DUAS tabelas novas e UMA função nova. Nenhuma tabela existente é alterada e nenhum dado
-- existente é lido ou alterado por esta migration (a função só roda quando a pessoa confirma, e antes mostra uma prévia).
--
--  - lancamentos_consolidados: marca o lançamento do banco que já absorveu um manual, para o Levia não casá-lo de novo
--    com outro manual de mesmo valor (dois cafés de R$ 10, por exemplo). Se o lançamento do banco sumir, a marca some junto.
--  - pares_recusados: o par que a pessoa disse "são dois", para o Levia não perguntar de novo. Se qualquer um dos dois
--    lançamentos sumir, a recusa some junto.
--  Ambas: leitura só para membro da casa com segundo fator (mesma regra das outras); escrita só pelo servidor.
--
--  - consolidar_lancamento_manual(p_casa, p_manual, p_banco, p_executar): só a chave de serviço executa. Confere que os dois
--    lançamentos são da casa, que um é manual e o outro não, que o valor (normalizado pelo tipo de conta) é igual e que
--    os dias (São Paulo) diferem em até 5. Recusa, sem gravar nada, quando há o que resolver à mão antes: espaços diferentes (Meu × Família), divisão, presente
--    oculto, transferência entre contas suas, conta a pagar ligada ao manual, marca de veículo nos dois lados, projeto
--    diferente, projeto de um lado e veículo do outro, fatura escolhida diferente, banco que já absorveu outro manual.
--    Com p_executar = false (padrão) só devolve o que aconteceria.
--    Regra de conflito: categoria por compra e observação escolhidas no manual VENCEM as do banco; ajustes de caixa
--    iguais não se repetem; tags se somam.

create table public.lancamentos_consolidados (
  banco_id uuid primary key references public.transacoes_bancarias (id) on delete cascade,
  casa_id uuid not null references public.casas (id) on delete cascade,
  consolidado_em timestamptz not null default now()
);

create index lancamentos_consolidados_casa_idx on public.lancamentos_consolidados (casa_id);

alter table public.lancamentos_consolidados enable row level security;
revoke all on public.lancamentos_consolidados from anon, authenticated;
grant select on public.lancamentos_consolidados to authenticated;
create policy lancamentos_consolidados_ver_da_minha_casa on public.lancamentos_consolidados
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

create table public.pares_recusados (
  casa_id uuid not null references public.casas (id) on delete cascade,
  manual_id uuid not null references public.transacoes_bancarias (id) on delete cascade,
  banco_id uuid not null references public.transacoes_bancarias (id) on delete cascade,
  recusado_em timestamptz not null default now(),
  primary key (manual_id, banco_id),
  check (manual_id <> banco_id)
);

create index pares_recusados_casa_idx on public.pares_recusados (casa_id);
create index pares_recusados_banco_idx on public.pares_recusados (banco_id);

alter table public.pares_recusados enable row level security;
revoke all on public.pares_recusados from anon, authenticated;
grant select on public.pares_recusados to authenticated;
create policy pares_recusados_ver_da_minha_casa on public.pares_recusados
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

create or replace function public.consolidar_lancamento_manual(p_casa uuid, p_manual uuid, p_banco uuid, p_executar boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  m record;
  b record;
  v_fluxo_m numeric;
  v_fluxo_b numeric;
  n_regra int; n_nota int; n_tags int; n_ajustes int; n_fatura int; n_projeto int; n_veiculo int;
begin
  if p_manual is null or p_banco is null or p_casa is null or p_manual = p_banco then
    raise exception 'invalido:lancamentos';
  end if;

  -- Trava as duas linhas, sempre na mesma ordem (id), para duas confirmações juntas não se cruzarem.
  perform 1 from public.transacoes_bancarias where id in (p_manual, p_banco) order by id for update;

  select t.id, t.casa_id, t.manual, t.valor, t.data, t.oculta_id, c.tipo as conta_tipo
    into m
    from public.transacoes_bancarias t
    join public.contas_bancarias c on c.id = t.conta_id
   where t.id = p_manual;
  if not found then raise exception 'nao_encontrado:manual'; end if;

  select t.id, t.casa_id, t.manual, t.valor, t.data, t.oculta_id, c.tipo as conta_tipo
    into b
    from public.transacoes_bancarias t
    join public.contas_bancarias c on c.id = t.conta_id
   where t.id = p_banco;
  if not found then raise exception 'nao_encontrado:banco'; end if;

  -- Os dois têm de ser da casa informada (cada espaço, Meu ou Família, é uma casa). Em espaços diferentes não se junta:
  -- tags, projeto e veículo de um espaço não podem passar para o outro.
  if m.casa_id <> p_casa or b.casa_id <> p_casa then
    raise exception '%', case when m.casa_id = b.casa_id then 'invalido:outra_casa' else 'conflito:espacos_diferentes' end;
  end if;

  if not m.manual then raise exception 'invalido:origem_nao_e_manual'; end if;
  if b.manual then raise exception 'invalido:destino_e_manual'; end if;

  -- Mesmo valor e mesmo sentido: conta corrente guarda a saída negativa, cartão guarda a compra positiva.
  v_fluxo_m := case when m.conta_tipo = 'CREDIT' then -m.valor else m.valor end;
  v_fluxo_b := case when b.conta_tipo = 'CREDIT' then -b.valor else b.valor end;
  if v_fluxo_m = 0 or v_fluxo_m <> v_fluxo_b then raise exception 'invalido:valores_diferentes'; end if;
  if abs((m.data at time zone 'America/Sao_Paulo')::date - (b.data at time zone 'America/Sao_Paulo')::date) > 5 then
    raise exception 'invalido:fora_da_janela';
  end if;

  -- O que precisa ser resolvido à mão antes.
  if m.oculta_id is not null or b.oculta_id is not null then raise exception 'conflito:oculta'; end if;
  if exists (select 1 from public.divisoes_transacao where transacao_id in (p_manual, p_banco)) then raise exception 'conflito:divisao'; end if;
  if exists (select 1 from public.transferencias_internas where transacao_id in (p_manual, p_banco) or contrapartida_id in (p_manual, p_banco)) then
    raise exception 'conflito:transferencia';
  end if;
  if exists (select 1 from public.pagamentos_conta where transacao_id = p_manual)
     or exists (select 1 from public.contas_a_pagar where transacao_origem_id = p_manual) then
    raise exception 'conflito:conta_a_pagar';
  end if;
  if exists (select 1 from public.lancamentos_consolidados where banco_id = p_banco) then raise exception 'conflito:ja_consolidado'; end if;

  if (exists (select 1 from public.projeto_gastos where transacao_id = p_manual) and exists (select 1 from public.veiculo_gastos where transacao_id = p_banco))
     or (exists (select 1 from public.veiculo_gastos where transacao_id = p_manual) and exists (select 1 from public.projeto_gastos where transacao_id = p_banco)) then
    raise exception 'conflito:projeto_e_veiculo';
  end if;
  if exists (select 1 from public.veiculo_gastos where transacao_id = p_manual) and exists (select 1 from public.veiculo_gastos where transacao_id = p_banco) then
    raise exception 'conflito:veiculo_nos_dois';
  end if;
  if exists (
    select 1 from public.projeto_gastos pm join public.projeto_gastos pb on pb.transacao_id = p_banco
     where pm.transacao_id = p_manual and (pm.projeto_id <> pb.projeto_id or pm.item_id is distinct from pb.item_id)
  ) then
    raise exception 'conflito:projeto_diferente';
  end if;
  if exists (
    select 1 from public.compras_fatura fm join public.compras_fatura fb on fb.transacao_id = p_banco
     where fm.transacao_id = p_manual and fm.mes <> fb.mes
  ) then
    raise exception 'conflito:fatura_diferente';
  end if;

  -- O que seria herdado pelo lançamento do banco.
  select count(*) into n_regra from public.regras_categoria where transacao_id = p_manual;
  select count(*) into n_nota from public.notas_transacao where transacao_id = p_manual;
  select count(*) into n_tags from public.tag_transacao where transacao_id = p_manual;
  select count(*) into n_ajustes from public.ajustes_caixa where transacao_id = p_manual;
  select count(*) into n_fatura from public.compras_fatura where transacao_id = p_manual;
  select count(*) into n_projeto from public.projeto_gastos where transacao_id = p_manual;
  select count(*) into n_veiculo from public.veiculo_gastos where transacao_id = p_manual;

  if p_executar then
    -- Categoria por compra e observação: o que a pessoa escolheu no manual vence.
    delete from public.regras_categoria where transacao_id = p_banco and n_regra > 0;
    update public.regras_categoria set transacao_id = p_banco where transacao_id = p_manual;

    delete from public.notas_transacao where transacao_id = p_banco and n_nota > 0;
    update public.notas_transacao set transacao_id = p_banco where transacao_id = p_manual;

    -- Ajustes de caixa (ex.: "é renda"): o mesmo tipo não se repete.
    delete from public.ajustes_caixa a
     where a.transacao_id = p_manual
       and exists (select 1 from public.ajustes_caixa x where x.transacao_id = p_banco and x.tipo = a.tipo);
    update public.ajustes_caixa set transacao_id = p_banco where transacao_id = p_manual;

    -- Fatura escolhida (cartão): se os dois têm, o mês já foi conferido como igual acima.
    delete from public.compras_fatura where transacao_id = p_manual and exists (select 1 from public.compras_fatura where transacao_id = p_banco);
    update public.compras_fatura set transacao_id = p_banco where transacao_id = p_manual;

    -- Tags se somam.
    insert into public.tag_transacao (tag_id, transacao_id, casa_id)
      select tag_id, p_banco, casa_id from public.tag_transacao where transacao_id = p_manual
      on conflict do nothing;

    -- Projeto: se os dois têm, o mesmo projeto e item já foi conferido acima.
    delete from public.projeto_gastos where transacao_id = p_manual and exists (select 1 from public.projeto_gastos where transacao_id = p_banco);
    update public.projeto_gastos set transacao_id = p_banco where transacao_id = p_manual;

    -- Veículo: os dois não podem ter (conferido acima); o abastecimento acompanha o gasto.
    update public.veiculo_gastos set transacao_id = p_banco where transacao_id = p_manual;

    insert into public.lancamentos_consolidados (banco_id, casa_id) values (p_banco, p_casa);

    -- O que sobrou ligado ao manual (tags, pares recusados) sai junto, em cascata.
    delete from public.transacoes_bancarias where id = p_manual and manual and casa_id = p_casa;
  end if;

  return jsonb_build_object(
    'executado', p_executar,
    'herda', jsonb_build_object('categoria', n_regra, 'observacao', n_nota, 'tags', n_tags, 'ajustes', n_ajustes, 'fatura', n_fatura, 'projeto', n_projeto, 'veiculo', n_veiculo)
  );
end;
$$;

revoke all on function public.consolidar_lancamento_manual(uuid, uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.consolidar_lancamento_manual(uuid, uuid, uuid, boolean) to service_role;
