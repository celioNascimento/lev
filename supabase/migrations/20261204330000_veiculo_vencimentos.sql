-- Lev: ferramenta Veículos (PR 5: vencimentos e CNH). Plano em docs/passagem-veiculos.md.
-- Só acrescenta DUAS tabelas novas. Nada existente é apagado nem reescrito.
--  - veiculo_vencimentos: o que vence. IPVA, licenciamento e seguro (um de cada por veículo), itens "outro" com nome (vistoria, extintor...)
--    e a CNH da pessoa. A CNH não tem veículo (veiculo_id nulo) e mora na casa PESSOAL de quem a cadastrou: só essa pessoa lê.
--    conta_a_pagar_id liga ao pagamento nas Contas a pagar (avulsa criada a partir do vencimento); nulo = sem conta.
--  - veiculo_vencimento_historico: as datas antigas de um vencimento renovado (e a conta que pagou aquela vez).
-- O dinheiro mora nas Contas: o custo do veículo lê o pagamento da conta ligada, sem guardar valor aqui.
-- Apagar o veículo leva vencimentos e histórico (cascata); apagar a conta a pagar só solta a ligação.
-- Quem lê: sou_membro_da_casa(casa_id), que já exige segundo fator E papel de adulto. Escrita só pelo servidor.

create table public.veiculo_vencimentos (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  veiculo_id uuid references public.veiculos (id) on delete cascade,
  tipo text not null check (tipo in ('ipva', 'licenciamento', 'seguro', 'outro', 'cnh')),
  nome text check (nome is null or length(btrim(nome)) between 2 and 60),
  vence_em date not null check (vence_em >= date '1950-01-01' and vence_em <= date '2100-12-31'),
  conta_a_pagar_id uuid references public.contas_a_pagar (id) on delete set null,
  criada_em timestamptz not null default now(),
  -- CNH é da pessoa (sem veículo); todo o resto é de um veículo. O "outro" precisa de nome; os demais não têm nome.
  check ((tipo = 'cnh') = (veiculo_id is null)),
  check ((tipo = 'outro') = (nome is not null))
);
create unique index veiculo_vencimentos_fixo_unico on public.veiculo_vencimentos (veiculo_id, tipo) where tipo in ('ipva', 'licenciamento', 'seguro');
create unique index veiculo_vencimentos_outro_unico on public.veiculo_vencimentos (veiculo_id, lower(btrim(nome))) where tipo = 'outro';
create unique index veiculo_vencimentos_cnh_unica on public.veiculo_vencimentos (casa_id) where tipo = 'cnh';
create unique index veiculo_vencimentos_conta_unica on public.veiculo_vencimentos (conta_a_pagar_id) where conta_a_pagar_id is not null;
create index veiculo_vencimentos_veiculo_id_idx on public.veiculo_vencimentos (veiculo_id);
create index veiculo_vencimentos_casa_id_idx on public.veiculo_vencimentos (casa_id);

create table public.veiculo_vencimento_historico (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  vencimento_id uuid not null references public.veiculo_vencimentos (id) on delete cascade,
  venceu_em date not null check (venceu_em >= date '1950-01-01'),
  conta_a_pagar_id uuid references public.contas_a_pagar (id) on delete set null,
  criada_em timestamptz not null default now()
);
create index veiculo_vencimento_historico_vencimento_idx on public.veiculo_vencimento_historico (vencimento_id, venceu_em desc);
create index veiculo_vencimento_historico_casa_id_idx on public.veiculo_vencimento_historico (casa_id);
create index veiculo_vencimento_historico_conta_idx on public.veiculo_vencimento_historico (conta_a_pagar_id);

alter table public.veiculo_vencimentos enable row level security;
alter table public.veiculo_vencimento_historico enable row level security;
revoke all on public.veiculo_vencimentos, public.veiculo_vencimento_historico from anon, authenticated;
grant select on public.veiculo_vencimentos, public.veiculo_vencimento_historico to authenticated;
create policy veiculo_vencimentos_ver_da_minha_casa on public.veiculo_vencimentos
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
create policy veiculo_vencimento_historico_ver_da_minha_casa on public.veiculo_vencimento_historico
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
