-- Lev: ferramenta Veículos (PR 1: cadastro). Plano em docs/passagem-veiculos.md.
-- Só acrescenta UMA tabela nova. Nada existente é apagado nem reescrito.
--  - veiculos: carro ou moto da casa (espaço Meu ou Família), com dados básicos e a marca de "arquivado".
-- Quem lê: sou_membro_da_casa(casa_id), que já exige segundo fator E papel de adulto. Filho e tablet (papel quadro) não leem nada daqui.
-- Escrita: só pelo servidor (cliente de serviço), depois de conferir a casa. Ninguém grava pelo navegador.
-- Apagar um veículo apaga só o que é dele (nas próximas entregas: leituras, abastecimentos etc.), nunca as movimentações do banco.

create table public.veiculos (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  tipo text not null check (tipo in ('carro', 'moto')),
  apelido text not null check (char_length(apelido) between 1 and 40),
  marca text check (marca is null or char_length(marca) between 1 and 40),
  modelo text check (modelo is null or char_length(modelo) between 1 and 60),
  ano integer check (ano is null or ano between 1950 and 2100),
  placa text check (placa is null or char_length(placa) between 7 and 8),
  combustivel text check (combustivel is null or combustivel in ('gasolina', 'etanol', 'flex', 'diesel', 'eletrico')),
  valor_compra numeric(12, 2) check (valor_compra is null or valor_compra >= 0),
  data_compra date,
  arquivado_em timestamptz,
  criada_em timestamptz not null default now()
);

create index veiculos_casa_id_idx on public.veiculos (casa_id);

alter table public.veiculos enable row level security;

revoke all on public.veiculos from anon, authenticated;
grant select on public.veiculos to authenticated;

create policy veiculos_ver_da_minha_casa on public.veiculos
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));
