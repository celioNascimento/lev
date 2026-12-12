-- Levia: contador de pedidos do Muse (docs/passagem-muse.md, PR 3a). Limite de 60 pedidos por minuto por chave.
-- A Vercel não tem memória compartilhada entre instâncias, então a contagem fica no banco: uma linha por chave e por minuto.
--
-- O que muda no banco: UMA tabela nova (muse_contador) e UMA função nova (muse_contar_pedido). Nada existente é alterado.
-- Proteção (mesmo padrão de chaves_muse): RLS ligado, NENHUMA política, acesso de anon/authenticated revogado; só o servidor usa.
-- Privacidade: guarda só o id da chave, o minuto e o total. Sem IP, sem rota, sem conteúdo.
-- Retenção: a própria função apaga o que tem mais de 1 hora.

create table public.muse_contador (
  chave_id uuid not null references public.chaves_muse (id) on delete cascade,
  minuto timestamptz not null,
  total integer not null default 0 check (total >= 0),
  primary key (chave_id, minuto)
);

alter table public.muse_contador enable row level security;
revoke all on public.muse_contador from anon, authenticated;

-- Conta mais um pedido da chave no minuto atual e devolve o total do minuto (já com este pedido). Atômica: dois pedidos ao mesmo tempo nunca contam o mesmo número.
create or replace function public.muse_contar_pedido(p_chave uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer;
begin
  insert into public.muse_contador (chave_id, minuto, total)
  values (p_chave, date_trunc('minute', now()), 1)
  on conflict (chave_id, minuto) do update set total = public.muse_contador.total + 1
  returning total into v_total;
  delete from public.muse_contador where minuto < now() - interval '1 hour';
  return v_total;
end;
$$;

revoke all on function public.muse_contar_pedido(uuid) from public, anon, authenticated;
grant execute on function public.muse_contar_pedido(uuid) to service_role;
