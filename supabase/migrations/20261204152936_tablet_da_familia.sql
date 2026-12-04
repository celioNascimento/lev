-- Lev: tablet da família (docs/passagem-cadastro-da-familia.md, PR 10).
-- Um adulto autorizado a gerir a família gera um código de uso único (vale 10 min; aqui fica só o HASH) e digita no tablet.
-- O tablet vira um login com papel 'quadro': entra na família sem permissão de gerir e SEM segundo fator.
-- A exceção é só deste papel e só nas funções do Quadro (sou_da_casa, meu_papel_na_casa, casas_do_quadro):
--   - sou_membro_da_casa continua exigindo adulto + aal2, então o tablet nunca lê dinheiro, projetos, contas a pagar nem cofre;
--   - o tablet só lê o Quadro (as gravações já recusam o papel 'quadro' nos serviços).
--  - casa_tablet_codigos: leitura só de quem pode gerir a casa; toda escrita pelo servidor (chave de serviço).
--  - tablet_concluir: grava, numa transação, o perfil (nome do tablet), a entrada como 'quadro' e o registro 'pareou_tablet'. Máximo de 3 tablets.
--  - gerir_desligar_tablet: tira o tablet da família e registra 'desligou_tablet'. O servidor apaga o login em seguida.

create table public.casa_tablet_codigos (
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

create index casa_tablet_codigos_casa_id_idx on public.casa_tablet_codigos (casa_id, criado_em desc);

alter table public.casa_tablet_codigos enable row level security;

create policy casa_tablet_codigos_ver on public.casa_tablet_codigos
  for select to authenticated
  using ((select public.posso_gerir_casa(casa_id)));

-- Qualquer papel. Adulto e filho precisam de segundo fator (aal2); o tablet (papel 'quadro') não tem como cadastrar um.
create or replace function public.sou_da_casa(p_casa_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.casa_membros m
     where m.casa_id = p_casa_id
       and m.user_id = (select auth.uid())
       and (m.papel = 'quadro' or (select auth.jwt() ->> 'aal') = 'aal2')
  );
$$;

create or replace function public.meu_papel_na_casa(p_casa_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.papel
    from public.casa_membros m
   where m.casa_id = p_casa_id
     and m.user_id = (select auth.uid())
     and (m.papel = 'quadro' or (select auth.jwt() ->> 'aal') = 'aal2');
$$;

create or replace function public.casas_do_quadro()
returns table (casa_id uuid, papel text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.casa_id, m.papel
    from public.casa_membros m
    join public.casas c on c.id = m.casa_id and c.tipo = 'familia'
   where m.user_id = (select auth.uid())
     and (m.papel = 'quadro' or (select auth.jwt() ->> 'aal') = 'aal2');
$$;

-- Conclui o código já "reservado" pelo servidor (usado_em preenchido) com o login do tablet já criado.
create function public.tablet_concluir(p_codigo uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_casa uuid;
  v_criador uuid;
  v_nome text;
  v_tablets int;
begin
  select c.casa_id, c.criado_por, c.nome into v_casa, v_criador, v_nome
    from public.casa_tablet_codigos c
   where c.id = p_codigo and c.usado_em is not null and c.usado_por is null
     for update;
  if not found then
    raise exception 'Código indisponível' using errcode = 'P0002';
  end if;
  perform 1 from public.casas c where c.id = v_casa and c.tipo = 'familia' for update;
  if not found then
    raise exception 'Família não encontrada' using errcode = 'P0002';
  end if;
  select count(*) into v_tablets from public.casa_membros m where m.casa_id = v_casa and m.papel = 'quadro';
  if v_tablets >= 3 then
    raise exception 'Tablets demais nesta família' using errcode = '23514';
  end if;
  insert into public.perfis_pessoa (user_id, nome) values (p_user, left(btrim(v_nome), 30))
    on conflict (user_id) do update set nome = excluded.nome;
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (v_casa, p_user, 'quadro', false);
  update public.casa_tablet_codigos set usado_por = p_user where id = p_codigo;
  insert into public.casa_registro (casa_id, ator_id, alvo_id, alvo_nome, acao) values (v_casa, v_criador, p_user, left(btrim(v_nome), 60), 'pareou_tablet');
end;
$$;

revoke all on function public.tablet_concluir(uuid, uuid) from public, anon, authenticated;
grant execute on function public.tablet_concluir(uuid, uuid) to service_role;

-- Desliga um tablet: ele deixa de ser da família na hora (sem membro, o RLS não devolve nada a esse login).
create function public.gerir_desligar_tablet(p_casa uuid, p_ator uuid, p_alvo uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_papel text;
  v_nome text;
begin
  perform 1 from public.casas c where c.id = p_casa for update;
  select m.papel into v_papel from public.casa_membros m where m.casa_id = p_casa and m.user_id = p_alvo;
  if not found then
    raise exception 'Esse tablet não faz parte da família' using errcode = 'P0002';
  end if;
  if v_papel <> 'quadro' then
    raise exception 'Só um tablet pode ser desligado aqui' using errcode = '23514';
  end if;
  select p.nome into v_nome from public.perfis_pessoa p where p.user_id = p_alvo;
  delete from public.casa_membros where casa_id = p_casa and user_id = p_alvo;
  insert into public.casa_registro (casa_id, ator_id, alvo_id, alvo_nome, acao) values (p_casa, p_ator, p_alvo, left(coalesce(nullif(btrim(v_nome), ''), 'Tablet'), 60), 'desligou_tablet');
end;
$$;

revoke all on function public.gerir_desligar_tablet(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.gerir_desligar_tablet(uuid, uuid, uuid) to service_role;
