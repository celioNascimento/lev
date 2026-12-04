-- Lev: ferramenta Veículos (PR 2: km, abastecimento e consumo). Plano em docs/passagem-veiculos.md.
-- Só acrescenta DUAS tabelas novas. Nada existente é apagado nem reescrito.
--  - veiculo_leituras: o km do painel digitado pela pessoa, com a data da leitura.
--  - veiculo_abastecimentos: data, litros (ou kWh no elétrico), km do painel e se o tanque foi enchido.
-- O km atual NÃO é guardado: é calculado (o maior entre leituras e abastecimentos). O valor em reais não mora aqui: vem da compra
-- ligada nas Contas (próxima entrega, que acrescenta a ligação por uma coluna nova).
-- Quem lê: sou_membro_da_casa(casa_id), que já exige segundo fator E papel de adulto. Filho e tablet (papel quadro) não leem nada daqui.
-- Escrita: só pelo servidor (cliente de serviço), depois de conferir a casa. Ninguém grava pelo navegador.
-- Apagar um veículo leva só os registros dele (cascata), nunca as movimentações do banco.

create table public.veiculo_leituras (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid not null references public.veiculos (id) on delete cascade,
  casa_id uuid not null references public.casas (id) on delete cascade,
  data date not null check (data >= date '1950-01-01'),
  km integer not null check (km between 0 and 2000000),
  criada_em timestamptz not null default now()
);

create index veiculo_leituras_veiculo_idx on public.veiculo_leituras (veiculo_id, data);
create index veiculo_leituras_casa_idx on public.veiculo_leituras (casa_id);

create table public.veiculo_abastecimentos (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid not null references public.veiculos (id) on delete cascade,
  casa_id uuid not null references public.casas (id) on delete cascade,
  data date not null check (data >= date '1950-01-01'),
  -- Litros; no veículo elétrico, kWh.
  quantidade numeric(8, 2) not null check (quantidade > 0 and quantidade <= 1000),
  km integer not null check (km between 0 and 2000000),
  tanque_cheio boolean not null default true,
  criada_em timestamptz not null default now()
);

create index veiculo_abastecimentos_veiculo_idx on public.veiculo_abastecimentos (veiculo_id, data);
create index veiculo_abastecimentos_casa_idx on public.veiculo_abastecimentos (casa_id);

alter table public.veiculo_leituras enable row level security;
alter table public.veiculo_abastecimentos enable row level security;

revoke all on public.veiculo_leituras from anon, authenticated;
revoke all on public.veiculo_abastecimentos from anon, authenticated;
grant select on public.veiculo_leituras to authenticated;
grant select on public.veiculo_abastecimentos to authenticated;

create policy veiculo_leituras_ver_da_minha_casa on public.veiculo_leituras
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

create policy veiculo_abastecimentos_ver_da_minha_casa on public.veiculo_abastecimentos
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
