-- Lev: excluir a própria conta (docs/passagem-lgpd.md, PR 4).
-- Carência de 30 dias (a conta fica suspensa e o pedido pode ser cancelado); depois, a exclusão é feita de uma vez só, por esta função.
--
-- O que muda no banco: UMA tabela nova (exclusoes_conta) e UMA função nova (excluir_conta_executar). Nenhuma tabela existente é alterada
-- e nenhum dado existente é lido ou alterado por esta migration (a função só roda quando alguém pede e a carência passa).
--
-- Como a proteção funciona (mesmo padrão de consentimentos): RLS ligado, NENHUMA política, acesso de anon/authenticated revogado.
-- Só o servidor (chave de serviço) lê e grava, depois de conferir o login. A função só pode ser chamada pela chave de serviço.
--
-- O que a função faz por uma pessoa (adulta) que sai, TUDO OU NADA (se algo falhar, nada muda):
--  1. Família com outros adultos: ela sai; se ela era a única com a permissão de gerir, outro adulto recebe a permissão.
--  2. Família em que ela é o último adulto: o filho cadastrado há mais tempo vira adulto e gestor (o banco não guarda idade; a ordem de
--     cadastro é o que existe). Como ele é menor, o aceite do responsável deixa de valer (revogado) e a leitura dos bancos da Família
--     é pausada e as autorizações do Open Finance são revogadas, até um novo aceite. Sem filho nenhum, a Família é apagada.
--  3. Cofre da Família: os itens criados por ela saem; se, sem ela, ninguém mais tem a chave, todos os itens saem (ninguém conseguiria abrir).
--  4. Anonimiza o que a identifica na Família (nome no registro e nos convites). Convites e códigos de tablet ainda não usados saem.
--  5. Se ela pediu para desconectar os bancos que autorizou, a leitura deles é pausada e as autorizações são revogadas.
-- O espaço Meu (casa pessoal) e o login saem em cascata quando o servidor apaga a conta (casas.dono_id e casa_membros têm cascade).

create table public.exclusoes_conta (
  id uuid primary key default gen_random_uuid(),
  -- Vira nulo quando o login é apagado: a linha fica só como prova de que a exclusão aconteceu (prazo de guarda no PR 6).
  user_id uuid references auth.users (id) on delete set null,
  pedida_em timestamptz not null default now(),
  -- Fim da carência (pedida_em + 30 dias).
  executar_em timestamptz not null,
  -- Escolha da pessoa sobre os bancos que autorizou na Família: false = manter lendo; true = desconectar.
  desconectar_bancos boolean not null default false,
  -- Conexões do Meu que foram pausadas no pedido (voltam a ler se a pessoa cancelar).
  conexoes_pausadas uuid[] not null default '{}',
  -- Itens do Pluggy que o Lev não conseguiu remover do Pluggy; ficam anotados para remoção manual.
  itens_pluggy text[] not null default '{}',
  cancelada_em timestamptz,
  concluida_em timestamptz,
  check (cancelada_em is null or concluida_em is null)
);

alter table public.exclusoes_conta enable row level security;
revoke all on public.exclusoes_conta from anon, authenticated;

-- Um pedido ativo por pessoa.
create unique index exclusoes_conta_ativa_idx
  on public.exclusoes_conta (user_id)
  where cancelada_em is null and concluida_em is null and user_id is not null;

create index exclusoes_conta_vencimento_idx
  on public.exclusoes_conta (executar_em)
  where cancelada_em is null and concluida_em is null;

create or replace function public.excluir_conta_executar(p_user uuid, p_desconectar_bancos boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_casa uuid;
  v_outros_adultos int;
  v_herdeiro uuid;
  v_herdeiros uuid[] := '{}';
  v_apagadas int := 0;
  v_itens text[] := '{}';
  v_mais text[];
  v_tinha_chave boolean;
  v_sobrou_chave boolean;
  v_familias uuid[] := '{}';
begin
  if p_user is null then
    raise exception 'Faltou a pessoa' using errcode = '22004';
  end if;
  if exists (select 1 from public.casa_membros m where m.user_id = p_user and m.papel <> 'adulto') then
    raise exception 'Só um adulto pede a exclusão da conta' using errcode = '23514';
  end if;

  for v_casa in
    select c.id
      from public.casas c
      join public.casa_membros m on m.casa_id = c.id and m.user_id = p_user
     where c.tipo = 'familia'
     order by c.id
       for update of c
  loop
    select count(*) into v_outros_adultos
      from public.casa_membros m where m.casa_id = v_casa and m.papel = 'adulto' and m.user_id <> p_user;

    if v_outros_adultos > 0 then
      -- A família continua com os outros adultos: garante alguém com a permissão de gerir.
      if not exists (select 1 from public.casa_membros m where m.casa_id = v_casa and m.pode_gerir and m.user_id <> p_user) then
        update public.casa_membros set pode_gerir = true
         where casa_id = v_casa
           and user_id = (select m.user_id from public.casa_membros m
                           where m.casa_id = v_casa and m.papel = 'adulto' and m.user_id <> p_user
                           order by m.criado_em, m.user_id limit 1);
      end if;
      if p_desconectar_bancos then
        update public.conexoes_bancarias set leitura_pausada_em = now()
         where casa_id = v_casa and leitura_pausada_em is null
           and id in (select k.conexao_id from public.consentimentos k where k.user_id = p_user and k.tipo = 'open_finance' and k.revogado_em is null);
        update public.consentimentos set revogado_em = now()
         where user_id = p_user and tipo = 'open_finance' and revogado_em is null
           and conexao_id in (select c2.id from public.conexoes_bancarias c2 where c2.casa_id = v_casa);
      end if;
    else
      select m.user_id into v_herdeiro
        from public.casa_membros m where m.casa_id = v_casa and m.papel = 'filho'
       order by m.criado_em, m.user_id limit 1;

      if v_herdeiro is null then
        -- Ninguém fica: a Família some com tudo o que ela tem (cascata).
        select coalesce(array_agg(b.pluggy_item_id), '{}') into v_mais from public.conexoes_bancarias b where b.casa_id = v_casa;
        v_itens := v_itens || v_mais;
        delete from public.casas where id = v_casa;
        v_apagadas := v_apagadas + 1;
        continue;
      end if;

      -- A Família passa ao filho cadastrado há mais tempo.
      update public.casa_membros set papel = 'adulto', pode_gerir = true where casa_id = v_casa and user_id = v_herdeiro;
      perform public.criar_casa_pessoal(v_herdeiro);
      insert into public.casa_registro (casa_id, ator_id, alvo_id, alvo_nome, acao, detalhe)
      values (v_casa, null, v_herdeiro,
              left(coalesce((select p.nome from public.perfis_pessoa p where p.user_id = v_herdeiro), 'Alguém da família'), 60),
              'mudou_papel', 'filho para adulto (passagem da família)');
      v_herdeiros := v_herdeiros || v_herdeiro;
      -- Sem o responsável, o aceite dele deixa de valer; e a leitura dos bancos espera um novo aceite.
      update public.consentimentos set revogado_em = now()
       where user_id = v_herdeiro and tipo = 'responsavel_menor' and revogado_em is null;
      update public.conexoes_bancarias set leitura_pausada_em = now() where casa_id = v_casa and leitura_pausada_em is null;
      update public.consentimentos set revogado_em = now()
       where tipo = 'open_finance' and revogado_em is null
         and conexao_id in (select c2.id from public.conexoes_bancarias c2 where c2.casa_id = v_casa);
    end if;

    -- Cofre: sai a chave dela; ficam só os itens de quem ainda pode abrir.
    select exists (select 1 from public.cofre_chave_casa k where k.casa_id = v_casa and k.user_id = p_user) into v_tinha_chave;
    delete from public.cofre_chave_casa where casa_id = v_casa and user_id = p_user;
    select exists (select 1 from public.cofre_chave_casa k where k.casa_id = v_casa) into v_sobrou_chave;
    if v_sobrou_chave then
      delete from public.cofre_itens where casa_id = v_casa and criado_por = p_user;
      if v_tinha_chave then
        insert into public.cofre_avisos_saida (casa_id, nome) values (v_casa, null);
      end if;
    else
      delete from public.cofre_itens where casa_id = v_casa;
    end if;

    -- Convites e códigos de tablet dela que ninguém usou não servem a mais ninguém.
    delete from public.casa_convites where casa_id = v_casa and criado_por = p_user and usado_em is null;
    delete from public.casa_tablet_codigos where casa_id = v_casa and criado_por = p_user and usado_em is null;

    v_familias := v_familias || v_casa;
  end loop;

  -- Tira o nome dela do que fica na Família.
  update public.casa_registro set alvo_nome = 'Ex-membro', alvo_id = null where alvo_id = p_user;
  update public.casa_convites set nome = 'Ex-membro' where usado_por = p_user;

  -- Sai das famílias que continuam (o aviso do cofre já foi tratado acima, sem nome).
  delete from public.casa_membros m where m.user_id = p_user and m.casa_id = any (v_familias);

  return jsonb_build_object('herdeiros', to_jsonb(v_herdeiros), 'familias_apagadas', v_apagadas, 'itens_pluggy', to_jsonb(v_itens));
end;
$$;

revoke all on function public.excluir_conta_executar(uuid, boolean) from public, anon, authenticated;
grant execute on function public.excluir_conta_executar(uuid, boolean) to service_role;
