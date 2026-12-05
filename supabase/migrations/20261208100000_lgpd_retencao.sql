-- Lev: retenção automática (docs/passagem-lgpd.md, PR 6).
-- Limpa o que passou do prazo de guarda. Os prazos NÃO ficam aqui: o servidor os passa à função (lib/privacidade/retencao.ts),
-- para haver um só lugar para mudar.
--
-- O que muda no banco: UMA tabela nova (retencao_execucoes, só contagens, sem dado pessoal) e UMA função nova (retencao_executar).
-- Nenhuma tabela existente é alterada e esta migration NÃO lê nem apaga nada: a função só roda quando o cron diário a chama.
--
-- Modo contagem (p_apagar = false): só conta o que SAIRIA, sem apagar nada. É o modo do primeiro ciclo. Só com p_apagar = true apaga.
-- Tudo ou nada: se uma regra falhar, nenhuma das outras vale.
--
-- Regras (cada prazo em dias, vindo de p_prazos):
--  1. convitesDias: convites de adulto vencidos, usados ou revogados há mais que o prazo.
--  2. codigosTabletDias: o mesmo para códigos de tablet.
--  3. cofreLixeiraDias: itens do cofre na lixeira (apagado_em) há mais que o prazo.
--  4. tarefasConferidasDias: tarefas do Quadro conferidas há mais que o prazo.
--  5. pedidosDecididosDias: pedidos do Quadro decididos há mais que o prazo.
--  6. textoPedidosDias: pedidos do titular de contas já excluídas (user_id nulo): o texto livre vira "[texto removido]"; a linha fica.
--  7. provasDias: prova sem titular (user_id nulo) mais antiga que o prazo: exclusões concluídas, consentimentos e pedidos do titular já respondidos.

create table public.retencao_execucoes (
  id uuid primary key default gen_random_uuid(),
  executada_em timestamptz not null default now(),
  -- false = só contou (nada foi apagado).
  apagou boolean not null,
  prazos jsonb not null,
  -- Quantas linhas cada regra apagaria (modo contagem) ou apagou/alterou (modo apagar).
  contagens jsonb not null
);

alter table public.retencao_execucoes enable row level security;
revoke all on public.retencao_execucoes from anon, authenticated;

create index retencao_execucoes_data_idx on public.retencao_execucoes (executada_em desc);

create or replace function public.retencao_executar(p_prazos jsonb, p_apagar boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chaves text[] := array['convitesDias', 'codigosTabletDias', 'cofreLixeiraDias', 'tarefasConferidasDias', 'pedidosDecididosDias', 'textoPedidosDias', 'provasDias'];
  v_chave text;
  v_valor int;
  v_agora timestamptz := now();
  v_conv int; v_cod int; v_cofre int; v_tar int; v_ped int; v_txt int;
  v_exc int; v_cons int; v_sol int;
  v_marca constant text := '[texto removido]';
  v_contagens jsonb;
begin
  if p_apagar is null then
    raise exception 'Faltou dizer se é para apagar ou só contar' using errcode = '22004';
  end if;
  -- Todo prazo precisa existir e ser de pelo menos 1 dia (um zero apagaria tudo o que já venceu hoje).
  foreach v_chave in array v_chaves loop
    if p_prazos is null or jsonb_typeof(p_prazos -> v_chave) is distinct from 'number' then
      raise exception 'Prazo ausente ou inválido: %', v_chave using errcode = '22023';
    end if;
    v_valor := (p_prazos ->> v_chave)::numeric::int;
    if v_valor < 1 then
      raise exception 'Prazo menor que 1 dia: %', v_chave using errcode = '22023';
    end if;
  end loop;

  if p_apagar then
    delete from public.casa_convites
     where least(coalesce(usado_em, 'infinity'), coalesce(revogado_em, 'infinity'), expira_em) < v_agora - make_interval(days => (p_prazos ->> 'convitesDias')::int);
    get diagnostics v_conv = row_count;

    delete from public.casa_tablet_codigos
     where least(coalesce(usado_em, 'infinity'), coalesce(revogado_em, 'infinity'), expira_em) < v_agora - make_interval(days => (p_prazos ->> 'codigosTabletDias')::int);
    get diagnostics v_cod = row_count;

    delete from public.cofre_itens
     where apagado_em is not null and apagado_em < v_agora - make_interval(days => (p_prazos ->> 'cofreLixeiraDias')::int);
    get diagnostics v_cofre = row_count;

    delete from public.quadro_tarefas
     where conferida_em is not null and conferida_em < v_agora - make_interval(days => (p_prazos ->> 'tarefasConferidasDias')::int);
    get diagnostics v_tar = row_count;

    delete from public.quadro_pedidos
     where decidida_em is not null and decidida_em < v_agora - make_interval(days => (p_prazos ->> 'pedidosDecididosDias')::int);
    get diagnostics v_ped = row_count;

    update public.solicitacoes_titular
       set descricao = v_marca,
           resposta = case when resposta is null then null else v_marca end
     where user_id is null
       and coalesce(respondida_em, criada_em) < v_agora - make_interval(days => (p_prazos ->> 'textoPedidosDias')::int)
       and (descricao <> v_marca or (resposta is not null and resposta <> v_marca));
    get diagnostics v_txt = row_count;

    delete from public.exclusoes_conta
     where user_id is null and concluida_em is not null
       and concluida_em < v_agora - make_interval(days => (p_prazos ->> 'provasDias')::int);
    get diagnostics v_exc = row_count;

    delete from public.consentimentos
     where user_id is null
       and coalesce(revogado_em, aceito_em) < v_agora - make_interval(days => (p_prazos ->> 'provasDias')::int);
    get diagnostics v_cons = row_count;

    delete from public.solicitacoes_titular
     where user_id is null and respondida_em is not null
       and respondida_em < v_agora - make_interval(days => (p_prazos ->> 'provasDias')::int);
    get diagnostics v_sol = row_count;
  else
    select count(*) into v_conv from public.casa_convites
     where least(coalesce(usado_em, 'infinity'), coalesce(revogado_em, 'infinity'), expira_em) < v_agora - make_interval(days => (p_prazos ->> 'convitesDias')::int);
    select count(*) into v_cod from public.casa_tablet_codigos
     where least(coalesce(usado_em, 'infinity'), coalesce(revogado_em, 'infinity'), expira_em) < v_agora - make_interval(days => (p_prazos ->> 'codigosTabletDias')::int);
    select count(*) into v_cofre from public.cofre_itens
     where apagado_em is not null and apagado_em < v_agora - make_interval(days => (p_prazos ->> 'cofreLixeiraDias')::int);
    select count(*) into v_tar from public.quadro_tarefas
     where conferida_em is not null and conferida_em < v_agora - make_interval(days => (p_prazos ->> 'tarefasConferidasDias')::int);
    select count(*) into v_ped from public.quadro_pedidos
     where decidida_em is not null and decidida_em < v_agora - make_interval(days => (p_prazos ->> 'pedidosDecididosDias')::int);
    select count(*) into v_txt from public.solicitacoes_titular
     where user_id is null
       and coalesce(respondida_em, criada_em) < v_agora - make_interval(days => (p_prazos ->> 'textoPedidosDias')::int)
       and (descricao <> v_marca or (resposta is not null and resposta <> v_marca));
    select count(*) into v_exc from public.exclusoes_conta
     where user_id is null and concluida_em is not null
       and concluida_em < v_agora - make_interval(days => (p_prazos ->> 'provasDias')::int);
    select count(*) into v_cons from public.consentimentos
     where user_id is null
       and coalesce(revogado_em, aceito_em) < v_agora - make_interval(days => (p_prazos ->> 'provasDias')::int);
    select count(*) into v_sol from public.solicitacoes_titular
     where user_id is null and respondida_em is not null
       and respondida_em < v_agora - make_interval(days => (p_prazos ->> 'provasDias')::int);
  end if;

  v_contagens := jsonb_build_object(
    'convites', v_conv, 'codigosTablet', v_cod, 'cofreLixeira', v_cofre, 'tarefasConferidas', v_tar, 'pedidosDecididos', v_ped,
    'textoPedidos', v_txt, 'provasExclusoes', v_exc, 'provasConsentimentos', v_cons, 'provasPedidos', v_sol
  );

  insert into public.retencao_execucoes (apagou, prazos, contagens) values (p_apagar, p_prazos, v_contagens);

  return jsonb_build_object('apagou', p_apagar, 'contagens', v_contagens);
end;
$$;

revoke all on function public.retencao_executar(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.retencao_executar(jsonb, boolean) to service_role;
