-- Lev: "presente oculto" (PR B de docs/passagem-categorias-renda-e-divisao.md; desenho em docs/passagem-presente-oculto.md).
-- Uma pessoa da FAMÍLIA esconde UM lançamento (e, se for compra parcelada, a série inteira) de um membro ou da casa toda, até uma data.
-- A linha some DE VERDADE para quem não pode ver (RLS no banco, não só na tela) e reaparece sozinha às 00:00 (Brasília) da data.
--  - ocultacoes_transacao: quem marcou, de quem esconde (casa toda = todos menos quem marcou, ou uma lista), até quando.
--    Só quem marcou lê esta tabela. Quem está oculto nem sabe que ela existe.
--  - transacoes_bancarias.oculta_id: aponta a ocultação. O trigger herda a ocultação da série para parcelas que o banco trouxer depois
--    (sem janela em que a parcela nova apareça).
--  - A policy de leitura de transacoes_bancarias passa a excluir a linha para quem está oculto. As tabelas que guardam dado da compra
--    (notas, categoria por compra, divisões, tags, projetos, ajustes, fatura, transferências) seguem a mesma regra.
--  - lancamentos_reservados: para quem está oculto, devolve SÓ valor, data, tipo, conta, moeda e parcela (sem nome, categoria nem data de
--    reaparecer), para totais, saldo e fatura continuarem batendo com o banco.
--  - ocultar_lancamento / mostrar_lancamento: só o servidor chama (como dividir_lancamento), com prévia e tudo-ou-nada.
-- Só acrescenta (tabela, coluna nula, funções, trigger) e recria as policies de leitura. Nenhum dado existente é apagado nem reescrito.

-- 1) Chave da série de uma compra parcelada, calculada no próprio SQL (marcar e casar usam a mesma função, então não há divergência).
create or replace function public.chave_serie_oculta(p_descricao text, p_total smallint, p_conta uuid)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  m text[];
  v_total int := p_total;
  v_base text;
begin
  m := regexp_match(p_descricao, '(?:^|[\s*-])(\d{1,2})/(\d{1,2})\s*$');
  if v_total is null then
    if m is null then
      return null;
    end if;
    v_total := m[2]::int;
    if v_total < 2 or v_total > 48 or m[1]::int < 1 or m[1]::int > v_total then
      return null;
    end if;
  end if;
  if v_total < 2 then
    return null;
  end if;
  v_base := regexp_replace(p_descricao, '\s*[*-]?\s*\d{1,2}/\d{1,2}\s*$', '');
  v_base := left(regexp_replace(lower(btrim(v_base)), '\s+', ' ', 'g'), 120);
  if length(v_base) < 2 then
    return null;
  end if;
  return v_base || '|' || v_total::text || '|' || p_conta::text;
end;
$$;

-- 2) A ocultação.
create table public.ocultacoes_transacao (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  criada_por uuid not null references auth.users (id) on delete cascade,
  casa_toda boolean not null default false,
  usuarios uuid[] not null default '{}',
  ate date not null,
  chave_serie text check (chave_serie is null or length(btrim(chave_serie)) between 3 and 300),
  criada_em timestamptz not null default now(),
  check (casa_toda or cardinality(usuarios) > 0),
  check (cardinality(usuarios) <= 20)
);
create index ocultacoes_transacao_casa_id_idx on public.ocultacoes_transacao (casa_id);
create index ocultacoes_transacao_serie_idx on public.ocultacoes_transacao (casa_id, chave_serie) where chave_serie is not null;

alter table public.ocultacoes_transacao enable row level security;
revoke all on public.ocultacoes_transacao from anon, authenticated;
grant select on public.ocultacoes_transacao to authenticated;
create policy ocultacoes_transacao_ver_as_minhas on public.ocultacoes_transacao
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id) and criada_por = (select auth.uid()));

alter table public.transacoes_bancarias
  add column oculta_id uuid references public.ocultacoes_transacao (id) on delete set null;
create index transacoes_bancarias_oculta_id_idx on public.transacoes_bancarias (oculta_id) where oculta_id is not null;

-- 3) "Esta ocultação está escondendo o lançamento de mim, agora?" (SECURITY DEFINER: quem está oculto não lê a tabela de ocultações).
-- Oculta enquanto hoje (Brasília) < ate; no dia `ate`, às 00:00, reaparece. Quem marcou nunca fica oculto.
create or replace function public.lancamento_oculto_de_mim(p_oculta_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_oculta_id is not null and exists (
    select 1
      from public.ocultacoes_transacao o
     where o.id = p_oculta_id
       and o.ate > (now() at time zone 'America/Sao_Paulo')::date
       and (select auth.uid()) is not null
       and o.criada_por <> (select auth.uid())
       and (o.casa_toda or (select auth.uid()) = any (o.usuarios))
  );
$$;

create or replace function public.transacao_oculta_de_mim(p_transacao uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_transacao is not null and coalesce((
    select public.lancamento_oculto_de_mim(t.oculta_id)
      from public.transacoes_bancarias t
     where t.id = p_transacao
  ), false);
$$;

revoke all on function public.lancamento_oculto_de_mim(uuid) from public, anon;
revoke all on function public.transacao_oculta_de_mim(uuid) from public, anon;
grant execute on function public.lancamento_oculto_de_mim(uuid) to authenticated;
grant execute on function public.transacao_oculta_de_mim(uuid) to authenticated;

-- 4) Policies de leitura: a linha some para quem está oculto.
drop policy transacoes_bancarias_ver_da_minha_casa on public.transacoes_bancarias;
create policy transacoes_bancarias_ver_da_minha_casa on public.transacoes_bancarias
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id) and (oculta_id is null or not public.lancamento_oculto_de_mim(oculta_id)));

drop policy notas_transacao_ver_da_minha_casa on public.notas_transacao;
create policy notas_transacao_ver_da_minha_casa on public.notas_transacao
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id) and not public.transacao_oculta_de_mim(transacao_id));

drop policy regras_categoria_ver_da_minha_casa on public.regras_categoria;
create policy regras_categoria_ver_da_minha_casa on public.regras_categoria
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id) and (transacao_id is null or not public.transacao_oculta_de_mim(transacao_id)));

drop policy divisoes_transacao_ver_da_minha_casa on public.divisoes_transacao;
create policy divisoes_transacao_ver_da_minha_casa on public.divisoes_transacao
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id) and (transacao_id is null or not public.transacao_oculta_de_mim(transacao_id)));

drop policy tag_transacao_ver_da_minha_casa on public.tag_transacao;
create policy tag_transacao_ver_da_minha_casa on public.tag_transacao
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id) and not public.transacao_oculta_de_mim(transacao_id));

drop policy projeto_gastos_ver_da_minha_casa on public.projeto_gastos;
create policy projeto_gastos_ver_da_minha_casa on public.projeto_gastos
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id) and (transacao_id is null or not public.transacao_oculta_de_mim(transacao_id)));

drop policy ajustes_caixa_ver_da_minha_casa on public.ajustes_caixa;
create policy ajustes_caixa_ver_da_minha_casa on public.ajustes_caixa
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id) and not public.transacao_oculta_de_mim(transacao_id));

drop policy compras_fatura_ver_da_minha_casa on public.compras_fatura;
create policy compras_fatura_ver_da_minha_casa on public.compras_fatura
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id) and not public.transacao_oculta_de_mim(transacao_id));

drop policy transferencias_internas_ver_da_minha_casa on public.transferencias_internas;
create policy transferencias_internas_ver_da_minha_casa on public.transferencias_internas
  for select to authenticated
  using (
    public.sou_membro_da_casa(casa_id)
    and (transacao_id is null or not public.transacao_oculta_de_mim(transacao_id))
    and (contrapartida_id is null or not public.transacao_oculta_de_mim(contrapartida_id))
  );

-- 5) Parcela nova que o banco trouxer depois herda a ocultação da série (antes de a linha ficar visível a alguém).
create or replace function public.herdar_ocultacao_da_serie()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chave text;
  v_id uuid;
begin
  if new.oculta_id is not null then
    return new;
  end if;
  v_chave := public.chave_serie_oculta(new.descricao, new.parcela_total, new.conta_id);
  if v_chave is null then
    return new;
  end if;
  select o.id into v_id
    from public.ocultacoes_transacao o
   where o.casa_id = new.casa_id
     and o.chave_serie = v_chave
     and o.ate > (now() at time zone 'America/Sao_Paulo')::date
   order by o.criada_em desc
   limit 1;
  new.oculta_id := v_id;
  return new;
end;
$$;

create trigger transacoes_bancarias_herdar_ocultacao
  before insert or update of descricao, parcela_total, conta_id on public.transacoes_bancarias
  for each row execute function public.herdar_ocultacao_da_serie();

revoke all on function public.herdar_ocultacao_da_serie() from public, anon, authenticated;

-- 6) O que quem está oculto enxerga no lugar da linha: só o necessário para os totais. Sem descrição, categoria nem a data de reaparecer.
create or replace function public.lancamentos_reservados(p_desde timestamptz)
returns table (
  id uuid,
  casa_id uuid,
  conta_id uuid,
  valor numeric,
  tipo text,
  data timestamptz,
  parcela_atual smallint,
  parcela_total smallint,
  moeda text,
  fatura_mes_previsto text,
  manual boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.casa_id, t.conta_id, t.valor, t.tipo, t.data, t.parcela_atual, t.parcela_total, t.moeda, t.fatura_mes_previsto, t.manual
    from public.transacoes_bancarias t
   where t.oculta_id is not null
     and t.data >= p_desde
     and public.sou_membro_da_casa(t.casa_id)
     and public.lancamento_oculto_de_mim(t.oculta_id)
   order by t.data desc
   limit 5000;
$$;

revoke all on function public.lancamentos_reservados(timestamptz) from public, anon;
grant execute on function public.lancamentos_reservados(timestamptz) to authenticated;

-- 7) Ocultar (ou alterar a data / os membros de uma ocultação que a própria pessoa já fez).
-- p_quem: quem marca (o servidor passa o id do login depois de conferir que a pessoa vê o lançamento).
-- p_chave_ts: chave da compra parcelada no formato do app (só para recusar quando a série já tem divisão ou projeto próprios).
create or replace function public.ocultar_lancamento(
  p_transacao uuid,
  p_quem uuid,
  p_casa_toda boolean,
  p_usuarios uuid[],
  p_ate date,
  p_chave_ts text default null,
  p_executar boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_casa uuid;
  v_conta uuid;
  v_descricao text;
  v_total smallint;
  v_categoria text;
  v_oculta uuid;
  v_tipo_casa text;
  v_chave text;
  v_ids uuid[];
  v_usuarios uuid[];
  v_dono uuid;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_id uuid;
begin
  select t.casa_id, t.conta_id, t.descricao, t.parcela_total, t.categoria, t.oculta_id
    into v_casa, v_conta, v_descricao, v_total, v_categoria, v_oculta
    from public.transacoes_bancarias t
   where t.id = p_transacao;
  if v_casa is null then
    raise exception 'LEV: Lançamento não encontrado.';
  end if;
  select c.tipo into v_tipo_casa from public.casas c where c.id = v_casa;
  if v_tipo_casa is distinct from 'familia' then
    raise exception 'LEV: Só dá para ocultar lançamentos da Família.';
  end if;
  if not exists (select 1 from public.casa_membros m where m.casa_id = v_casa and m.user_id = p_quem) then
    raise exception 'LEV: Quem marca precisa ser da casa.';
  end if;
  if p_ate is null or p_ate <= v_hoje or p_ate > v_hoje + 365 then
    raise exception 'LEV: Escolha uma data futura (até 1 ano) para o lançamento reaparecer.';
  end if;

  v_usuarios := coalesce(p_usuarios, '{}');
  select coalesce(array_agg(distinct u), '{}') into v_usuarios from unnest(v_usuarios) u where u <> p_quem;
  if not coalesce(p_casa_toda, false) and cardinality(v_usuarios) = 0 then
    raise exception 'LEV: Escolha de quem ocultar (um membro ou a casa toda).';
  end if;
  if exists (select 1 from unnest(v_usuarios) u where not exists (select 1 from public.casa_membros m where m.casa_id = v_casa and m.user_id = u)) then
    raise exception 'LEV: Só dá para ocultar de quem é da casa.';
  end if;

  if v_categoria in ('Credit card payment', 'Same person transfer')
     or exists (select 1 from public.transferencias_internas ti where ti.transacao_id = p_transacao or ti.contrapartida_id = p_transacao) then
    raise exception 'LEV: Pagamento de fatura e dinheiro entre contas suas não se ocultam.';
  end if;

  -- Já oculto por outra pessoa: só ela muda.
  if v_oculta is not null then
    select o.criada_por into v_dono from public.ocultacoes_transacao o where o.id = v_oculta and o.ate > v_hoje;
    if v_dono is not null and v_dono <> p_quem then
      raise exception 'LEV: Este lançamento já foi ocultado por outra pessoa.';
    end if;
  end if;

  -- O que vai ficar oculto: o lançamento e, sendo parcelado, a série inteira da mesma conta.
  v_chave := public.chave_serie_oculta(v_descricao, v_total, v_conta);
  if v_chave is null then
    v_ids := array[p_transacao];
  else
    select array_agg(t.id) into v_ids
      from public.transacoes_bancarias t
     where t.casa_id = v_casa
       and t.conta_id = v_conta
       and (t.id = p_transacao or public.chave_serie_oculta(t.descricao, t.parcela_total, t.conta_id) = v_chave);
  end if;

  if exists (select 1 from public.transferencias_internas ti where ti.transacao_id = any (v_ids) or ti.contrapartida_id = any (v_ids)) then
    raise exception 'LEV: Pagamento de fatura e dinheiro entre contas suas não se ocultam.';
  end if;
  if exists (select 1 from public.tag_transacao tt where tt.transacao_id = any (v_ids))
     or exists (select 1 from public.projeto_gastos g where g.transacao_id = any (v_ids) or (p_chave_ts is not null and g.casa_id = v_casa and g.chave_parcela = p_chave_ts))
     or exists (select 1 from public.divisoes_transacao d where d.transacao_id = any (v_ids) or (p_chave_ts is not null and d.casa_id = v_casa and d.chave_parcela = p_chave_ts)) then
    raise exception 'LEV: Este lançamento tem tag, projeto ou divisão em todas as parcelas. Tire isso antes de ocultar.';
  end if;
  if p_chave_ts is not null and (length(btrim(p_chave_ts)) not between 3 and 200 or p_chave_ts not like '%|' || v_conta::text) then
    raise exception 'LEV: Compra parcelada não reconhecida.';
  end if;

  if p_executar then
    if v_oculta is not null and v_dono = p_quem then
      update public.ocultacoes_transacao
         set casa_toda = coalesce(p_casa_toda, false), usuarios = v_usuarios, ate = p_ate, chave_serie = v_chave
       where id = v_oculta;
      v_id := v_oculta;
    else
      insert into public.ocultacoes_transacao (casa_id, criada_por, casa_toda, usuarios, ate, chave_serie)
      values (v_casa, p_quem, coalesce(p_casa_toda, false), v_usuarios, p_ate, v_chave)
      returning id into v_id;
    end if;
    update public.transacoes_bancarias set oculta_id = v_id where id = any (v_ids);
  end if;

  return jsonb_build_object('executado', p_executar, 'lancamentos', cardinality(v_ids), 'serie', v_chave is not null, 'ate', p_ate);
end;
$$;

revoke all on function public.ocultar_lancamento(uuid, uuid, boolean, uuid[], date, text, boolean) from public, anon, authenticated;

-- 8) Mostrar de novo (desmarcar): só quem marcou.
create or replace function public.mostrar_lancamento(p_transacao uuid, p_quem uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_oculta uuid;
  v_dono uuid;
  v_n int;
begin
  select t.oculta_id into v_oculta from public.transacoes_bancarias t where t.id = p_transacao;
  if v_oculta is null then
    raise exception 'LEV: Este lançamento não está oculto.';
  end if;
  select o.criada_por into v_dono from public.ocultacoes_transacao o where o.id = v_oculta;
  if v_dono is distinct from p_quem then
    raise exception 'LEV: Só quem ocultou pode mostrar de novo.';
  end if;
  update public.transacoes_bancarias set oculta_id = null where oculta_id = v_oculta;
  get diagnostics v_n = row_count;
  delete from public.ocultacoes_transacao where id = v_oculta;
  return jsonb_build_object('lancamentos', v_n);
end;
$$;

revoke all on function public.mostrar_lancamento(uuid, uuid) from public, anon, authenticated;
