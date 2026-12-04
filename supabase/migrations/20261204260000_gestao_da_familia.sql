-- Lev: gestão da família (docs/passagem-cadastro-da-familia.md, PR 7).
-- Prepara o cadastro de adultos, filhos e tablet. Nada aparece para ninguém enquanto a chave FAMILIA_CADASTRO_ABERTO
-- (variável de ambiente na Vercel) estiver desligada; o banco só ganha a estrutura.
--  - casa_membros.pode_gerir: adulto autorizado a incluir, remover e mudar papéis. Hoje todo adulto de uma casa de família começa autorizado.
--  - posso_gerir_casa(casa): adulto + segundo fator + autorizado.
--  - casa_registro: quem fez o quê (inclusão, remoção, mudança de papel ou de permissão). Leitura só de quem pode gerir; escrita só pelo servidor.
--  - gerir_remover_membro / gerir_mudar_papel / gerir_definir_gestor: as três mudanças sensíveis, atômicas (travam a casa) e só para o servidor.
--    Nunca deixam a família sem ao menos um adulto autorizado.

alter table public.casa_membros
  add column pode_gerir boolean not null default false,
  add constraint casa_membros_gestor_e_adulto check (not pode_gerir or papel = 'adulto');

-- Quem já é adulto de uma casa de família continua mandando nela (Célio e Giselle). A casa pessoal não tem gestão.
update public.casa_membros m
   set pode_gerir = true
  from public.casas c
 where c.id = m.casa_id and c.tipo = 'familia' and m.papel = 'adulto';

create function public.posso_gerir_casa(p_casa_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.jwt() ->> 'aal') = 'aal2'
     and exists (
       select 1
         from public.casa_membros m
        where m.casa_id = p_casa_id
          and m.user_id = (select auth.uid())
          and m.papel = 'adulto'
          and m.pode_gerir
     );
$$;

revoke all on function public.posso_gerir_casa(uuid) from public, anon;
grant execute on function public.posso_gerir_casa(uuid) to authenticated;

create table public.casa_registro (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  ator_id uuid references auth.users (id) on delete set null,
  alvo_id uuid,
  alvo_nome text check (alvo_nome is null or char_length(alvo_nome) <= 60),
  acao text not null check (acao in (
    'removeu_membro', 'mudou_papel', 'deu_permissao', 'tirou_permissao',
    'criou_convite', 'revogou_convite', 'aceitou_convite',
    'cadastrou_filho', 'redefiniu_acesso', 'pareou_tablet', 'desligou_tablet'
  )),
  detalhe text check (detalhe is null or char_length(detalhe) <= 200),
  criado_em timestamptz not null default now()
);

create index casa_registro_casa_id_idx on public.casa_registro (casa_id, criado_em desc);

alter table public.casa_registro enable row level security;

create policy casa_registro_ver on public.casa_registro
  for select to authenticated
  using ((select public.posso_gerir_casa(casa_id)));

-- Tira alguém da família (perde o acesso; o que ela criou continua na família). Não tira o último adulto autorizado.
create function public.gerir_remover_membro(p_casa uuid, p_ator uuid, p_alvo uuid, p_alvo_nome text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_gestor boolean;
  v_outros int;
begin
  perform 1 from public.casas c where c.id = p_casa for update;
  select m.pode_gerir into v_gestor from public.casa_membros m where m.casa_id = p_casa and m.user_id = p_alvo;
  if not found then
    raise exception 'Essa pessoa não faz parte da família' using errcode = 'P0002';
  end if;
  if v_gestor then
    select count(*) into v_outros from public.casa_membros m where m.casa_id = p_casa and m.pode_gerir and m.user_id <> p_alvo;
    if v_outros = 0 then
      raise exception 'A família precisa de pelo menos um adulto autorizado' using errcode = '23514';
    end if;
  end if;
  delete from public.casa_membros where casa_id = p_casa and user_id = p_alvo;
  insert into public.casa_registro (casa_id, ator_id, alvo_id, alvo_nome, acao) values (p_casa, p_ator, p_alvo, left(p_alvo_nome, 60), 'removeu_membro');
end;
$$;

-- Só filho vira adulto (quando cresce). Quem deixa de ser filho ganha a sua casa pessoal e entra sem autorização de gerir.
create function public.gerir_mudar_papel(p_casa uuid, p_ator uuid, p_alvo uuid, p_alvo_nome text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_papel text;
begin
  perform 1 from public.casas c where c.id = p_casa for update;
  select m.papel into v_papel from public.casa_membros m where m.casa_id = p_casa and m.user_id = p_alvo;
  if not found then
    raise exception 'Essa pessoa não faz parte da família' using errcode = 'P0002';
  end if;
  if v_papel <> 'filho' then
    raise exception 'Só um filho pode passar a adulto' using errcode = '23514';
  end if;
  update public.casa_membros set papel = 'adulto' where casa_id = p_casa and user_id = p_alvo;
  perform public.criar_casa_pessoal(p_alvo);
  insert into public.casa_registro (casa_id, ator_id, alvo_id, alvo_nome, acao, detalhe) values (p_casa, p_ator, p_alvo, left(p_alvo_nome, 60), 'mudou_papel', 'filho para adulto');
end;
$$;

-- Dá ou tira a autorização de gerir a família de um adulto. Nunca tira a do último autorizado.
create function public.gerir_definir_gestor(p_casa uuid, p_ator uuid, p_alvo uuid, p_alvo_nome text, p_valor boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_papel text;
  v_gestor boolean;
  v_outros int;
begin
  perform 1 from public.casas c where c.id = p_casa for update;
  select m.papel, m.pode_gerir into v_papel, v_gestor from public.casa_membros m where m.casa_id = p_casa and m.user_id = p_alvo;
  if not found then
    raise exception 'Essa pessoa não faz parte da família' using errcode = 'P0002';
  end if;
  if v_papel <> 'adulto' then
    raise exception 'Só um adulto pode gerir a família' using errcode = '23514';
  end if;
  if not p_valor and v_gestor then
    select count(*) into v_outros from public.casa_membros m where m.casa_id = p_casa and m.pode_gerir and m.user_id <> p_alvo;
    if v_outros = 0 then
      raise exception 'A família precisa de pelo menos um adulto autorizado' using errcode = '23514';
    end if;
  end if;
  update public.casa_membros set pode_gerir = p_valor where casa_id = p_casa and user_id = p_alvo;
  insert into public.casa_registro (casa_id, ator_id, alvo_id, alvo_nome, acao) values (p_casa, p_ator, p_alvo, left(p_alvo_nome, 60), case when p_valor then 'deu_permissao' else 'tirou_permissao' end);
end;
$$;

-- As três só o servidor chama (chave de serviço), depois de conferir no código que quem pede é adulto autorizado da casa.
revoke all on function public.gerir_remover_membro(uuid, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.gerir_mudar_papel(uuid, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.gerir_definir_gestor(uuid, uuid, uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.gerir_remover_membro(uuid, uuid, uuid, text) to service_role;
grant execute on function public.gerir_mudar_papel(uuid, uuid, uuid, text) to service_role;
grant execute on function public.gerir_definir_gestor(uuid, uuid, uuid, text, boolean) to service_role;
