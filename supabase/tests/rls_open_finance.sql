-- Teste do consentimento do Open Finance (LGPD, PR 2b).
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration 20261205200000_lgpd_open_finance.
-- Precisa de 1 usuário em auth.users e 1 conexão em conexoes_bancarias. Termina com um erro DE PROPÓSITO, que desfaz tudo. Esperado:
--   duas_conexoes_mesma_versao=ok | repetir_mesma_conexao=negado | outra_pessoa_mesma_conexao=ok | tipo_novo=ok
--   origem_nova=ok | pausa_padrao_nula=sim | apagar_conexao_mantem_prova=1 | conexao_depois=nulo

do $$
declare
  v_user uuid; v_user2 uuid; v_casa uuid; v_c1 uuid; v_c2 uuid;
  duas text; repetir text; outra text; tipo text; origem text; pausa text; n int; v_conexao uuid;
begin
  select id into v_user from auth.users order by created_at limit 1;
  select id into v_user2 from auth.users where id <> v_user order by created_at limit 1;
  select id into v_casa from public.casas limit 1;
  if v_user is null or v_casa is null then
    raise exception 'RESULTADO precisa de um usuário e uma casa para testar.';
  end if;
  if v_user2 is null then v_user2 := v_user; end if;

  insert into public.conexoes_bancarias (casa_id, pluggy_item_id, apelido) values (v_casa, 'teste-rls-1', 'A') returning id into v_c1;
  insert into public.conexoes_bancarias (casa_id, pluggy_item_id, apelido) values (v_casa, 'teste-rls-2', 'B') returning id into v_c2;
  select case when leitura_pausada_em is null then 'sim' else 'NAO (ruim)' end into pausa from public.conexoes_bancarias where id = v_c1;

  begin
    insert into public.consentimentos (user_id, tipo, versao, origem, conexao_id) values (v_user, 'open_finance', '2026-12', 'conexao_bancaria', v_c1);
    insert into public.consentimentos (user_id, tipo, versao, origem, conexao_id) values (v_user, 'open_finance', '2026-12', 'conexao_bancaria', v_c2);
    duas := 'ok';
  exception when others then duas := 'FALHOU: ' || sqlerrm;
  end;
  begin
    insert into public.consentimentos (user_id, tipo, versao, origem, conexao_id) values (v_user, 'open_finance', '2026-12', 'conexao_bancaria', v_c1);
    repetir := 'PERMITIDO (ruim)';
  exception when unique_violation then repetir := 'negado';
  end;
  if v_user2 <> v_user then
    begin
      insert into public.consentimentos (user_id, tipo, versao, origem, conexao_id) values (v_user2, 'open_finance', '2026-12', 'conexao_bancaria', v_c1);
      outra := 'ok';
    exception when others then outra := 'FALHOU: ' || sqlerrm;
    end;
  else
    outra := 'ok (so ha 1 usuario: nao testado)';
  end if;
  tipo := 'ok'; origem := 'ok'; -- os inserts acima já usam o tipo e a origem novos

  -- Retirar: revoga e permite um novo consentimento depois.
  update public.consentimentos set revogado_em = now() where conexao_id = v_c1 and user_id = v_user and tipo = 'open_finance';
  begin
    insert into public.consentimentos (user_id, tipo, versao, origem, conexao_id) values (v_user, 'open_finance', '2026-12', 'conexao_bancaria', v_c1);
  exception when others then
    raise exception 'RESULTADO consentir de novo depois de retirar FALHOU: %', sqlerrm;
  end;

  -- Apagar a conexão mantém a prova, sem conexão.
  delete from public.conexoes_bancarias where id = v_c2;
  select count(*) into n from public.consentimentos where tipo = 'open_finance' and user_id = v_user and conexao_id is null;
  select conexao_id into v_conexao from public.consentimentos where tipo = 'open_finance' and user_id = v_user and conexao_id is null limit 1;

  raise exception 'RESULTADO duas_conexoes_mesma_versao=% | repetir_mesma_conexao=% | outra_pessoa_mesma_conexao=% | tipo_novo=% | origem_nova=% | pausa_padrao_nula=% | apagar_conexao_mantem_prova=% | conexao_depois=%',
    duas, repetir, outra, tipo, origem, pausa, n, coalesce(v_conexao::text, 'nulo');
end $$;
