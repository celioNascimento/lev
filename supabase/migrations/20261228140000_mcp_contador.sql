-- Levia: limite de chamadas por conexão do Claude (docs/passagem-mcp.md, PR 3). Mesmo desenho do muse_contador (20261212230000).
-- A Vercel não tem memória compartilhada entre chamadas, por isso quem conta é o banco.
--
-- O que muda no banco: UMA tabela nova (mcp_contador) e UMA função nova (mcp_contar_chamada). Nada existente é alterado.
-- Depende de 20261228130000_conexoes_mcp (aplicar antes).
-- Proteção: RLS ligado, NENHUMA política, acesso de anon/authenticated revogado; só o servidor usa.
-- Privacidade: guarda só o id da conexão, o minuto e o total. Sem IP, sem ferramenta, sem conteúdo.
-- Retenção: a própria função apaga o que tem mais de 1 hora. A conexão apagada leva as contagens junto.

create table public.mcp_contador (
  conexao_id uuid not null references public.conexoes_mcp (id) on delete cascade,
  minuto timestamptz not null,
  total integer not null default 0 check (total >= 0),
  primary key (conexao_id, minuto)
);

alter table public.mcp_contador enable row level security;
revoke all on public.mcp_contador from anon, authenticated;

-- Conta mais uma chamada da conexão no minuto atual e devolve o total do minuto (já com esta). Atômica.
create or replace function public.mcp_contar_chamada(p_conexao uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer;
begin
  insert into public.mcp_contador (conexao_id, minuto, total)
  values (p_conexao, date_trunc('minute', now()), 1)
  on conflict (conexao_id, minuto) do update set total = public.mcp_contador.total + 1
  returning total into v_total;
  delete from public.mcp_contador where minuto < now() - interval '1 hour';
  return v_total;
end;
$$;

revoke all on function public.mcp_contar_chamada(uuid) from public, anon, authenticated;
grant execute on function public.mcp_contar_chamada(uuid) to service_role;
