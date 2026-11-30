-- Lev: importação de extratos (CSV/OFX do banco) para consolidar meses anteriores, nas MESMAS tabelas do banco.
-- Só acrescenta: uma tabela de lotes (para desfazer uma importação inteira) e três colunas novas em
-- transacoes_bancarias com padrão "não é importada". Nenhuma linha existente muda.
-- A sincronização do Pluggy só grava linhas com pluggy_id, então nunca toca nas importadas.

-- 1) Lotes: um por arquivo importado. Apagar o lote apaga só as movimentações dele (on delete cascade).
create table public.importacoes (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  conta_id uuid not null references public.contas_bancarias (id) on delete cascade,
  arquivo text not null,
  quantidade integer not null check (quantidade >= 0),
  criada_em timestamptz not null default now()
);

create index importacoes_casa_id_idx on public.importacoes (casa_id);
create index importacoes_conta_id_idx on public.importacoes (conta_id);

alter table public.importacoes enable row level security;
revoke all on public.importacoes from anon, authenticated;
grant select on public.importacoes to authenticated;
create policy importacoes_ver_da_minha_casa on public.importacoes
  for select to authenticated
  using (public.sou_membro_da_casa(casa_id));

-- 2) Movimentações: importada = veio de arquivo, sem pluggy_id. id_externo = identificador que o próprio banco deu.
alter table public.transacoes_bancarias
  add column importada boolean not null default false,
  add column id_externo text,
  add column lote_id uuid references public.importacoes (id) on delete cascade;

alter table public.transacoes_bancarias
  drop constraint transacoes_bancarias_origem_coerente;

alter table public.transacoes_bancarias
  add constraint transacoes_bancarias_origem_coerente check (
    (manual and not importada and pluggy_id is null)
    or (not manual and not importada and pluggy_id is not null)
    or (importada and not manual and pluggy_id is null and lote_id is not null)
  );

-- Importar o mesmo arquivo duas vezes não duplica. O valor entra na chave porque o banco repete o
-- identificador no par entrada/saída (ex.: Pix no crédito).
create unique index transacoes_importadas_id_externo_unico
  on public.transacoes_bancarias (conta_id, id_externo, valor)
  where id_externo is not null;

create index transacoes_lote_id_idx on public.transacoes_bancarias (lote_id) where lote_id is not null;

-- As políticas de leitura (RLS) de transacoes_bancarias continuam as mesmas; a escrita segue só pelo servidor.
