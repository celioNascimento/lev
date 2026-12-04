-- Lev: ferramenta Veículos (PR 4: manutenção). Plano em docs/passagem-veiculos.md.
-- Só acrescenta DUAS tabelas novas. Nada existente é apagado nem reescrito.
--  - veiculo_planos: os itens de manutenção que a pessoa confirmou para o veículo (óleo, pneus...), a cada X km e/ou X meses (ao menos um).
--  - veiculo_manutencoes: serviço feito. Um serviço com vários itens vira uma linha por item, todas com o mesmo servico_id, data, km e gasto_id.
--    plano_id é nulo para um item avulso ("outro serviço") ou se o plano foi apagado (a descrição fica). gasto_id liga ao veiculo_gastos
--    (o dinheiro mora nas Contas); nulo = valor não informado.
-- Apagar o veículo leva planos e serviços (cascata), nunca as compras. Apagar um plano mantém o histórico dos serviços.
-- Quem lê: sou_membro_da_casa(casa_id), que já exige segundo fator E papel de adulto. Escrita só pelo servidor.

create table public.veiculo_planos (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  veiculo_id uuid not null references public.veiculos (id) on delete cascade,
  nome text not null check (length(btrim(nome)) between 2 and 60),
  a_cada_km integer check (a_cada_km is null or a_cada_km between 1 and 500000),
  a_cada_meses integer check (a_cada_meses is null or a_cada_meses between 1 and 120),
  criada_em timestamptz not null default now(),
  check (a_cada_km is not null or a_cada_meses is not null)
);
create unique index veiculo_planos_nome_unico on public.veiculo_planos (veiculo_id, lower(btrim(nome)));
create index veiculo_planos_casa_id_idx on public.veiculo_planos (casa_id);

create table public.veiculo_manutencoes (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  veiculo_id uuid not null references public.veiculos (id) on delete cascade,
  servico_id uuid not null,
  plano_id uuid references public.veiculo_planos (id) on delete set null,
  descricao text not null check (length(btrim(descricao)) between 2 and 80),
  data date not null check (data >= date '1950-01-01'),
  km integer not null check (km between 0 and 2000000),
  gasto_id uuid references public.veiculo_gastos (id) on delete set null,
  criada_em timestamptz not null default now()
);
-- Um plano aparece uma vez por serviço.
create unique index veiculo_manutencoes_plano_por_servico on public.veiculo_manutencoes (servico_id, plano_id) where plano_id is not null;
create index veiculo_manutencoes_veiculo_id_idx on public.veiculo_manutencoes (veiculo_id, data desc);
create index veiculo_manutencoes_casa_id_idx on public.veiculo_manutencoes (casa_id);
create index veiculo_manutencoes_plano_id_idx on public.veiculo_manutencoes (plano_id);
create index veiculo_manutencoes_gasto_id_idx on public.veiculo_manutencoes (gasto_id);

alter table public.veiculo_planos enable row level security;
alter table public.veiculo_manutencoes enable row level security;
revoke all on public.veiculo_planos, public.veiculo_manutencoes from anon, authenticated;
grant select on public.veiculo_planos, public.veiculo_manutencoes to authenticated;
create policy veiculo_planos_ver_da_minha_casa on public.veiculo_planos
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
create policy veiculo_manutencoes_ver_da_minha_casa on public.veiculo_manutencoes
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
