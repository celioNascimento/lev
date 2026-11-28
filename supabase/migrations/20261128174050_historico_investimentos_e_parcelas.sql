-- Lev: (1) histórico diário dos investimentos, para mostrar a evolução ao longo do tempo;
-- (2) dados de parcelamento nas compras do cartão, lidos do Pluggy (creditCardMetadata).
-- Só acrescenta: nenhuma coluna ou linha existente é alterada ou apagada.
-- Escrita apenas pelo servidor (sync, chave de serviço); usuários só leem, e só da própria casa.

-- 1) Um retrato por investimento por dia (no fuso de São Paulo). Reler no mesmo dia atualiza o retrato.
create table public.historico_investimentos (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  investimento_id uuid not null references public.investimentos (id) on delete cascade,
  dia date not null,
  saldo numeric(16, 2) not null,
  valor_aplicado numeric(16, 2),
  registrado_em timestamptz not null default now(),
  unique (investimento_id, dia)
);

create index historico_investimentos_casa_dia_idx on public.historico_investimentos (casa_id, dia desc);
create index historico_investimentos_investimento_id_idx on public.historico_investimentos (investimento_id);

alter table public.historico_investimentos enable row level security;
revoke all on public.historico_investimentos from anon, authenticated;
grant select on public.historico_investimentos to authenticated;
create policy historico_investimentos_ver_da_minha_casa on public.historico_investimentos
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

-- 2) Parcelamento das compras do cartão. Tudo opcional: nem toda compra é parcelada e nem todo
-- banco informa. Os valores aparecem a partir da próxima leitura de cada compra.
alter table public.transacoes_bancarias
  add column parcela_atual smallint,
  add column parcela_total smallint,
  add column valor_total_compra numeric(16, 2),   -- só em alguns bancos
  add column fatura_pluggy_id text;               -- fatura em que a compra caiu, quando informado
