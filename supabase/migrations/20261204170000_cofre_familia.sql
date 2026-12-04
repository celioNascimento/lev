-- Lev: cofre de senhas, PR 2 = espaço FAMÍLIA (docs/passagem-cofre-de-senhas.md).
-- O cofre continua CIFRADO NO APARELHO: o banco só guarda texto cifrado e chaves públicas. Nenhuma coluna daqui tem senha ou chave aberta.
--  - cofre_chave_casa: a "chave da família" (CK) envelopada PARA CADA pessoa liberada (ECDH P-256 entre o par de chaves de quem libera e o de
--    quem recebe; o envelope é um bloco AES-GCM). Sem linha aqui, a pessoa NÃO abre as senhas da Família, mesmo sendo membro da casa
--    (é assim que os filhos ficam de fora). Só adultos são liberados, um a um, por quem já tem a chave.
--    A linha em que `user_id = de_user_id` é a criação da chave (uma por casa): quem ativa o cofre da Família. Sem girar chave na saída.
--  - cofre_avisos_saida: quando uma pessoa que tinha a chave sai da casa, o banco apaga o envelope dela e registra o aviso, que os outros
--    veem como faixa no cofre ("troque as senhas críticas") até cada um dispensar.
--  - cofre_membros(casa): quem divide a casa, o nome, a chave PÚBLICA (para liberar) e se já está liberado. Só responde a membro (2º fator).
--  - cofre_dispensar_aviso(aviso): o membro marca o aviso como lido (só para ele).
-- Só acrescenta tabelas e funções novas. Nenhum dado existente é tocado. O único delete é o do gatilho de saída (apaga o envelope de quem saiu).

create table public.cofre_chave_casa (
  casa_id uuid not null references public.casas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  de_user_id uuid references auth.users (id) on delete set null,
  de_chave_publica text not null check (length(de_chave_publica) between 20 and 4096),
  formato smallint not null default 1,
  envelope text not null check (length(envelope) between 20 and 4096),
  criado_em timestamptz not null default now(),
  primary key (casa_id, user_id)
);

-- Uma criação da chave por casa (duas pessoas ativando ao mesmo tempo não criam duas chaves).
create unique index cofre_chave_casa_uma_origem on public.cofre_chave_casa (casa_id) where user_id = de_user_id;

alter table public.cofre_chave_casa enable row level security;
revoke all on public.cofre_chave_casa from anon, authenticated;
grant select on public.cofre_chave_casa to authenticated;
create policy cofre_chave_casa_ver_a_minha on public.cofre_chave_casa
  for select to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt() ->> 'aal') = 'aal2' and public.sou_membro_da_casa(casa_id));

-- Defesa extra (o servidor já confere): a chave só vale na casa de FAMÍLIA, para quem é membro dela e já tem cofre.
create or replace function public.cofre_chave_casa_conferir()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.casas c where c.id = new.casa_id and c.tipo = 'familia') then
    raise exception 'LEV: a chave do cofre só existe na casa da família';
  end if;
  if not exists (select 1 from public.casa_membros m where m.casa_id = new.casa_id and m.user_id = new.user_id) then
    raise exception 'LEV: só quem é da casa pode receber a chave do cofre';
  end if;
  if not exists (select 1 from public.cofre_perfis p where p.user_id = new.user_id) then
    raise exception 'LEV: a pessoa precisa criar o cofre dela antes de receber a chave da família';
  end if;
  return new;
end;
$$;

create trigger cofre_chave_casa_conferir_ins
  before insert on public.cofre_chave_casa
  for each row execute function public.cofre_chave_casa_conferir();

create table public.cofre_avisos_saida (
  id uuid primary key default gen_random_uuid(),
  casa_id uuid not null references public.casas (id) on delete cascade,
  nome text check (nome is null or length(nome) <= 60),
  saiu_em timestamptz not null default now(),
  dispensado_por uuid[] not null default '{}'
);

create index cofre_avisos_saida_casa_idx on public.cofre_avisos_saida (casa_id);

alter table public.cofre_avisos_saida enable row level security;
revoke all on public.cofre_avisos_saida from anon, authenticated;
grant select on public.cofre_avisos_saida to authenticated;
create policy cofre_avisos_saida_ver_da_minha_casa on public.cofre_avisos_saida
  for select to authenticated
  using (
    public.sou_membro_da_casa(casa_id)
    and (select auth.jwt() ->> 'aal') = 'aal2'
    and not ((select auth.uid()) = any (dispensado_por))
  );

-- Quem sai da casa perde o envelope (o acesso às senhas da Família) e os outros são avisados. Só avisa se a pessoa TINHA a chave.
-- Se a casa inteira está sendo apagada (cascata), o aviso não tem onde ficar e é ignorado.
create or replace function public.cofre_ao_sair_da_casa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tinha boolean;
  v_nome text;
begin
  delete from public.cofre_chave_casa where casa_id = old.casa_id and user_id = old.user_id returning true into v_tinha;
  if coalesce(v_tinha, false) then
    select nome into v_nome from public.perfis_pessoa where user_id = old.user_id;
    insert into public.cofre_avisos_saida (casa_id, nome) values (old.casa_id, v_nome);
  end if;
  return old;
exception when foreign_key_violation then
  return old;
end;
$$;

revoke all on function public.cofre_ao_sair_da_casa() from public, anon, authenticated;

create trigger cofre_ao_sair_da_casa
  after delete on public.casa_membros
  for each row execute function public.cofre_ao_sair_da_casa();

-- Quem divide a casa da família: nome, chave pública (para quem libera) e se já tem a chave. Só responde a membro, com 2º fator.
create or replace function public.cofre_membros(p_casa uuid)
returns table (user_id uuid, nome text, chave_publica text, liberado boolean, sou_eu boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id,
         p.nome,
         cp.chave_publica,
         exists (select 1 from public.cofre_chave_casa k where k.casa_id = p_casa and k.user_id = m.user_id),
         m.user_id = (select auth.uid())
    from public.casa_membros m
    join public.casas c on c.id = m.casa_id and c.tipo = 'familia'
    left join public.perfis_pessoa p on p.user_id = m.user_id
    left join public.cofre_perfis cp on cp.user_id = m.user_id
   where m.casa_id = p_casa
     and public.sou_membro_da_casa(p_casa)
     and (select auth.jwt() ->> 'aal') = 'aal2'
   order by m.criado_em;
$$;

revoke all on function public.cofre_membros(uuid) from public, anon;
grant execute on function public.cofre_membros(uuid) to authenticated;

-- O membro dispensa o aviso de saída (só some para ele). Devolve false se não é membro, sem 2º fator ou já tinha dispensado.
create or replace function public.cofre_dispensar_aviso(p_aviso uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  if (select auth.jwt() ->> 'aal') is distinct from 'aal2' then
    return false;
  end if;
  update public.cofre_avisos_saida a
     set dispensado_por = array_append(a.dispensado_por, (select auth.uid()))
   where a.id = p_aviso
     and public.sou_membro_da_casa(a.casa_id)
     and not ((select auth.uid()) = any (a.dispensado_por));
  get diagnostics v_n = row_count;
  return v_n > 0;
end;
$$;

revoke all on function public.cofre_dispensar_aviso(uuid) from public, anon;
grant execute on function public.cofre_dispensar_aviso(uuid) to authenticated;
