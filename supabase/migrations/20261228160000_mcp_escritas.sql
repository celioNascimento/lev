-- Levia: limite de mudanças diretas no Quadro por conexão do Claude (docs/passagem-mcp.md, PR 5). Mesmo desenho do mcp_contador.
-- O Claude grava direto na lista de compras, nas tarefas e nos lembretes; o teto de 30 por hora evita que um erro dele encha o Quadro da família.
-- A Vercel não tem memória compartilhada entre chamadas, por isso quem conta é o banco.
--
-- O que muda no banco: UMA tabela nova (mcp_escritas) e UMA função nova (mcp_contar_escrita). Nada existente é alterado.
-- Depende de 20261228130000_conexoes_mcp (aplicar antes).
-- Proteção: RLS ligado, NENHUMA política, acesso de anon/authenticated revogado; só o servidor usa.
-- Privacidade: guarda só o id da conexão, o minuto e o total. Sem IP, sem ferramenta, sem conteúdo.
-- Retenção: a própria função apaga o que tem mais de 2 horas. A conexão apagada leva as contagens junto.

create table public.mcp_escritas (
  conexao_id uuid not null references public.conexoes_mcp (id) on delete cascade,
  minuto timestamptz not null,
  total integer not null default 0 check (total >= 0),
  primary key (conexao_id, minuto)
);

alter table public.mcp_escritas enable row level security;
revoke all on public.mcp_escritas from anon, authenticated;

-- Conta mais uma mudança da conexão e devolve o total da última hora (já com esta). Atômica.
create or replace function public.mcp_contar_escrita(p_conexao uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer;
begin
  insert into public.mcp_escritas (conexao_id, minuto, total)
  values (p_conexao, date_trunc('minute', now()), 1)
  on conflict (conexao_id, minuto) do update set total = public.mcp_escritas.total + 1;
  delete from public.mcp_escritas where minuto < now() - interval '2 hours';
  select coalesce(sum(total), 0)::integer into v_total from public.mcp_escritas where conexao_id = p_conexao and minuto > now() - interval '1 hour';
  return v_total;
end;
$$;

revoke all on function public.mcp_contar_escrita(uuid) from public, anon, authenticated;
grant execute on function public.mcp_contar_escrita(uuid) to service_role;
