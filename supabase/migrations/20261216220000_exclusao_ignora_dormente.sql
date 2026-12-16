-- Levia: a exclusão de conta não passa a Família a um filho sem acesso (docs/passagem-perfil-dormente-filhos.md, PR 4).
-- NÃO APLICADA ainda: só vai para a homologação com um "pode aplicar" explícito.
--
-- O que muda: a função excluir_conta_executar (substituída por inteiro, mesma assinatura e mesmas regras) passa a
--   1. escolher como herdeiro da Família só um filho COM acesso (um filho dormente tem o login bloqueado: se herdasse, ninguém entraria na Família);
--   2. quando não sobra herdeiro e a Família é apagada, devolver os filhos dormentes dela em "dormentes_apagados", para o servidor apagar também o login
--      bloqueado de cada um (a ficha sai em cascata com a Família).
-- Nenhuma linha existente é alterada por este arquivo; só a função é trocada.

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
  v_dormentes uuid[] := '{}';
  v_dorm uuid[];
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
        from public.casa_membros m where m.casa_id = v_casa and m.papel = 'filho' and not m.dormente
       order by m.criado_em, m.user_id limit 1;

      if v_herdeiro is null then
        -- Ninguém fica: a Família some com tudo o que ela tem (cascata).
        select coalesce(array_agg(b.pluggy_item_id), '{}') into v_mais from public.conexoes_bancarias b where b.casa_id = v_casa;
        v_itens := v_itens || v_mais;
        -- Filhos sem acesso (dormentes) vão junto com a Família e a ficha deles; o servidor apaga também o login bloqueado de cada um.
        select coalesce(array_agg(m.user_id), '{}') into v_dorm from public.casa_membros m where m.casa_id = v_casa and m.dormente;
        v_dormentes := v_dormentes || v_dorm;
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

  return jsonb_build_object('herdeiros', to_jsonb(v_herdeiros), 'familias_apagadas', v_apagadas, 'itens_pluggy', to_jsonb(v_itens), 'dormentes_apagados', to_jsonb(v_dormentes));
end;
$$;

revoke all on function public.excluir_conta_executar(uuid, boolean) from public, anon, authenticated;
grant execute on function public.excluir_conta_executar(uuid, boolean) to service_role;
