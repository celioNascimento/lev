-- Lev: perfil de cada pessoa (B2 b0 de docs/passagem-presente-oculto.md). Hoje guarda só o nome; foi pensado para crescer.
--  - perfis_pessoa: UMA linha por login (vale nos dois espaços, Meu e Família). `nome` é o que os outros veem; `preferencias` (JSON)
--    é o lugar para o que o Lev for aprendendo da pessoa (horários, jeito de falar, ajustes do assistente). Quando uma preferência se
--    firmar, vira coluna própria numa migration. Nada de segredo (senha, chave) nem dado sensível aqui.
--    Só a própria pessoa lê a sua linha (com 2º fator). Quem grava é o servidor, depois de conferir o login.
--  - membros_da_casa: o que as outras pessoas da casa enxergam de você, SÓ o nome (a linha inteira, com as preferências, fica privada).
-- Só acrescenta (tabela e função). Nenhum dado existente é tocado.

create table public.perfis_pessoa (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nome text not null check (length(btrim(nome)) between 1 and 30),
  preferencias jsonb not null default '{}'::jsonb check (jsonb_typeof(preferencias) = 'object' and pg_column_size(preferencias) <= 16384),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.perfis_pessoa enable row level security;
revoke all on public.perfis_pessoa from anon, authenticated;
grant select on public.perfis_pessoa to authenticated;
create policy perfis_pessoa_ver_o_meu on public.perfis_pessoa
  for select to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt() ->> 'aal') = 'aal2');

-- Quem divide a casa com a pessoa, com o nome. Só responde a membro da casa (com 2º fator). Quem ainda não escolheu nome vem com nome nulo.
create or replace function public.membros_da_casa(p_casa uuid)
returns table (user_id uuid, nome text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, p.nome
    from public.casa_membros m
    left join public.perfis_pessoa p on p.user_id = m.user_id
   where m.casa_id = p_casa
     and public.sou_membro_da_casa(p_casa)
   order by m.criado_em;
$$;

revoke all on function public.membros_da_casa(uuid) from public, anon;
grant execute on function public.membros_da_casa(uuid) to authenticated;
