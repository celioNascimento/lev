-- Levia: perfil dormente do filho e ficha da criança (docs/passagem-perfil-dormente-filhos.md, PR 1).
-- NÃO APLICADA ainda: só vai para a homologação com um "pode aplicar" explícito.
--
-- O que muda no banco:
--   1. casa_membros ganha a coluna "dormente" (boolean, padrão false). TABELA EXISTENTE ALTERADA: coluna nova com padrão, as linhas que já
--      existem ficam "false" (nada muda para elas). Regra: só filho pode ser dormente. Dormente = filho cadastrado pelos pais que ainda não
--      recebeu acesso: o servidor cria o login bloqueado, com senha que ninguém conhece. "Dar acesso" é a única saída desse estado.
--   2. Duas funções novas, só do servidor: filho_cadastrar_dormente (mesma regra e mesmo limite de 8 filhos do filho_cadastrar) e filho_dar_acesso.
--   3. Duas tabelas novas:
--        filho_fichas          parte ABERTA da ficha (apelido, nascimento, escola, série, turno, professor, contato da escola).
--        filho_fichas_sensivel parte SENSÍVEL (local de nascimento, saúde, marcos e memórias), guardada CIFRADA pelo servidor (AES-256-GCM).
--                              O banco só vê um texto ilegível; a chave fica só na Vercel (FICHA_FILHO_CHAVES), nunca no banco nem no código.
--
-- Proteção:
--   - filho_fichas: RLS ligado. Lê: adulto da casa (com segundo fator) e o próprio filho (só depois de ter acesso, pois só então ele consegue entrar).
--     Ninguém escreve pelo app direto: só o servidor (chave de serviço), depois de conferir que quem pede é adulto da casa.
--   - filho_fichas_sensivel: RLS ligado, NENHUMA política, acesso de anon/authenticated revogado. Só o servidor lê e decifra.
--   - Tudo some junto quando o filho sai da casa (on delete cascade a partir de casa_membros) ou a casa é apagada.
--
-- Privacidade: dados de criança (LGPD art. 14) e de saúde (art. 11). Entram no inventário de LGPD e na exportação/exclusão (PR 4).

alter table public.casa_membros
  add column dormente boolean not null default false;

alter table public.casa_membros
  add constraint casa_membros_dormente_so_filho check (not dormente or papel = 'filho');

-- Cadastra o filho dormente: perfil + entrada na família como filho dormente + registro, numa transação.
-- O servidor cria antes o login (bloqueado, senha aleatória que nunca é mostrada) e confere que quem pede é adulto autorizado a gerir a casa.
create function public.filho_cadastrar_dormente(p_casa uuid, p_ator uuid, p_user uuid, p_nome text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_filhos int;
begin
  perform 1 from public.casas c where c.id = p_casa and c.tipo = 'familia' for update;
  if not found then
    raise exception 'Família não encontrada' using errcode = 'P0002';
  end if;
  select count(*) into v_filhos from public.casa_membros m where m.casa_id = p_casa and m.papel = 'filho';
  if v_filhos >= 8 then
    raise exception 'Filhos demais nesta família' using errcode = '23514';
  end if;
  insert into public.perfis_pessoa (user_id, nome) values (p_user, left(btrim(p_nome), 30))
    on conflict (user_id) do update set nome = excluded.nome;
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir, dormente) values (p_casa, p_user, 'filho', false, true);
  insert into public.casa_registro (casa_id, ator_id, alvo_id, alvo_nome, acao) values (p_casa, p_ator, p_user, left(btrim(p_nome), 60), 'cadastrou_filho_dormente');
end;
$$;

-- Dá acesso ao filho dormente: tira o estado dormente e registra. O servidor define a senha provisória e libera o login antes de chamar.
create function public.filho_dar_acesso(p_casa uuid, p_ator uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nome text;
begin
  update public.casa_membros m set dormente = false
   where m.casa_id = p_casa and m.user_id = p_user and m.papel = 'filho' and m.dormente;
  if not found then
    raise exception 'Filho dormente não encontrado' using errcode = 'P0002';
  end if;
  select p.nome into v_nome from public.perfis_pessoa p where p.user_id = p_user;
  insert into public.casa_registro (casa_id, ator_id, alvo_id, alvo_nome, acao) values (p_casa, p_ator, p_user, left(coalesce(nullif(btrim(v_nome), ''), 'Filho'), 60), 'deu_acesso_ao_filho');
end;
$$;

revoke all on function public.filho_cadastrar_dormente(uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.filho_cadastrar_dormente(uuid, uuid, uuid, text) to service_role;
revoke all on function public.filho_dar_acesso(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.filho_dar_acesso(uuid, uuid, uuid) to service_role;

-- Parte aberta da ficha. Uma por filho.
create table public.filho_fichas (
  user_id uuid primary key,
  casa_id uuid not null,
  apelido text check (apelido is null or char_length(apelido) between 1 and 30),
  nascimento date,
  escola text check (escola is null or char_length(escola) between 1 and 80),
  serie text check (serie is null or char_length(serie) between 1 and 40),
  turno text check (turno is null or turno in ('manha', 'tarde', 'integral', 'noite')),
  professor text check (professor is null or char_length(professor) between 1 and 60),
  contato_escola text check (contato_escola is null or char_length(contato_escola) between 1 and 80),
  -- Os pais decidem se o filho vê a parte de saúde quando assumir o perfil.
  saude_liberada boolean not null default false,
  atualizada_em timestamptz not null default now(),
  atualizada_por uuid references auth.users (id) on delete set null,
  foreign key (casa_id, user_id) references public.casa_membros (casa_id, user_id) on delete cascade
);

create index filho_fichas_casa_idx on public.filho_fichas (casa_id);

-- Parte sensível: só texto cifrado. "versao_chave" diz com qual chave foi cifrado (rotação).
create table public.filho_fichas_sensivel (
  user_id uuid primary key,
  casa_id uuid not null,
  versao_chave integer not null check (versao_chave >= 1),
  cifrado text not null check (char_length(cifrado) between 1 and 20000),
  atualizada_em timestamptz not null default now(),
  foreign key (casa_id, user_id) references public.casa_membros (casa_id, user_id) on delete cascade
);

create index filho_fichas_sensivel_casa_idx on public.filho_fichas_sensivel (casa_id);

alter table public.filho_fichas enable row level security;
alter table public.filho_fichas_sensivel enable row level security;

revoke all on public.filho_fichas from anon, authenticated;
revoke all on public.filho_fichas_sensivel from anon, authenticated;
grant select on public.filho_fichas to authenticated;

-- Adulto da casa (com segundo fator) lê a ficha dos filhos; o filho lê só a própria. Escrita: nenhuma política = negada (só o servidor).
create policy filho_fichas_ver on public.filho_fichas
  for select to authenticated
  using (
    (select public.meu_papel_na_casa(casa_id)) = 'adulto'
    or (user_id = (select auth.uid()) and (select public.sou_da_casa(casa_id)))
  );
