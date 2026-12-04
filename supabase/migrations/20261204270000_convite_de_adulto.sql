-- Lev: convite de adulto de uso único (docs/passagem-cadastro-da-familia.md, PR 8).
-- Um adulto autorizado a gerir a família gera um convite; o código só existe no link que ele recebe (aqui fica só o HASH).
-- Vale 48 h e uma vez. Quem aceita escolhe a própria senha e entra SEM a permissão de gerir.
--  - casa_convites: leitura só de quem pode gerir a casa; toda escrita pelo servidor (chave de serviço).
--  - convite_concluir: grava, numa transação, o perfil, a entrada na família e o registro de quem aceitou.

create table public.casa_convites (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  criado_por uuid references auth.users (id) on delete set null,
  codigo_hash text not null unique check (char_length(codigo_hash) = 64),
  nome text not null check (char_length(btrim(nome)) between 1 and 30),
  expira_em timestamptz not null,
  usado_em timestamptz,
  usado_por uuid references auth.users (id) on delete set null,
  revogado_em timestamptz,
  criado_em timestamptz not null default now()
);

create index casa_convites_casa_id_idx on public.casa_convites (casa_id, criado_em desc);

alter table public.casa_convites enable row level security;

create policy casa_convites_ver on public.casa_convites
  for select to authenticated
  using ((select public.posso_gerir_casa(casa_id)));

-- Conclui o convite já "reservado" pelo servidor (usado_em preenchido): perfil, entrada como adulto sem permissão de gerir, registro.
create function public.convite_concluir(p_convite uuid, p_user uuid, p_nome text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_casa uuid;
begin
  select c.casa_id into v_casa from public.casa_convites c where c.id = p_convite and c.usado_em is not null and c.usado_por is null for update;
  if not found then
    raise exception 'Convite indisponível' using errcode = 'P0002';
  end if;
  insert into public.perfis_pessoa (user_id, nome) values (p_user, left(btrim(p_nome), 30))
    on conflict (user_id) do update set nome = excluded.nome;
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (v_casa, p_user, 'adulto', false);
  update public.casa_convites set usado_por = p_user where id = p_convite;
  insert into public.casa_registro (casa_id, ator_id, alvo_id, alvo_nome, acao) values (v_casa, p_user, p_user, left(btrim(p_nome), 60), 'aceitou_convite');
end;
$$;

revoke all on function public.convite_concluir(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.convite_concluir(uuid, uuid, text) to service_role;
