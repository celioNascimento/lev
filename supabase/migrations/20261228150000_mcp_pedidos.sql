-- Levia: o Claude conectado PROPÕE e a pessoa confirma no app, na mesma fila dos pedidos do Muse (docs/passagem-mcp.md, PR 4).
-- Depende de 20261228130000_conexoes_mcp (aplicar antes).
--
-- O que muda no banco (DUAS TABELAS EXISTENTES ALTERADAS, nenhuma tabela nova):
--   1. muse_pedidos ganha "origem" ('muse' ou 'claude'; os pedidos que já existem ficam 'muse') e "conexao_id" (a conexão do Claude
--      que pediu; nula nos do Muse). "chave_id" passa a aceitar nulo, e um check amarra: pedido do Muse tem chave e não tem conexão;
--      pedido do Claude tem conexão e não tem chave. Os pedidos que já existem continuam válidos.
--   2. quadro_compromissos: o check de "origem" passa a aceitar 'claude' (além de nulo e 'muse'). Nenhuma linha existente muda.
-- Nenhuma política nova: muse_pedidos segue com RLS ligado, sem política e sem acesso para anon/authenticated (só o servidor lê e grava).
-- A conexão do Claude só INSERE o pedido; quem cria ou apaga de verdade é o app, com a sessão do dono (adulto, senha + código), ao confirmar.
--
-- Privacidade: o mesmo conteúdo que os pedidos do Muse já guardam, com origem na Anthropic (Claude). Retenção igual: decidido ou vencido
-- é apagado em 30 dias pela limpeza que já existe. A conexão apagada (30 dias depois de desligada) leva os pedidos dela junto.

alter table public.muse_pedidos
  alter column chave_id drop not null,
  add column origem text not null default 'muse' check (origem in ('muse', 'claude')),
  add column conexao_id uuid references public.conexoes_mcp (id) on delete cascade;

alter table public.muse_pedidos
  add constraint muse_pedidos_quem_pede_check check (
    (origem = 'muse' and chave_id is not null and conexao_id is null)
    or (origem = 'claude' and conexao_id is not null and chave_id is null)
  );

create index muse_pedidos_conexao_idx on public.muse_pedidos (conexao_id, criado_em desc) where conexao_id is not null;

-- O check antigo de origem foi criado sem nome (junto com a coluna), então acha-se pelo texto da definição.
do $$
declare r record;
begin
  for r in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.quadro_compromissos'::regclass
      and c.contype = 'c'
      and (pg_get_constraintdef(c.oid) ilike '%origem%')
  loop
    execute format('alter table public.quadro_compromissos drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.quadro_compromissos
  add constraint quadro_compromissos_origem_check check (origem is null or origem in ('muse', 'claude'));
