-- Teste da função excluir_conta_executar (LGPD, PR 4).
-- Rode em HOMOLOGAÇÃO (SQL Editor), depois de aplicar a migration 20261206100000_lgpd_exclusao_conta.
-- Cria pessoas e famílias de mentira, roda a função e confere o resultado. Termina com um erro DE PROPÓSITO, que desfaz tudo
-- (nada fica gravado). Esperado: a linha RESULTADO com todas as conferências "ok":
--   passagem_ao_filho | promoveu_mais_antigo | gestor_ao_outro_adulto | familia_sem_ninguem_apagada
--   cofre_so_itens_dos_que_ficam | cofre_sem_chave_apaga_tudo | aviso_sem_nome | bancos_pausados_na_passagem
--   manter_bancos_nao_pausa | anonimizou_registro | convite_nao_usado_saiu | bloqueia_filho | so_servico_executa

do $$
declare
  a1 uuid := gen_random_uuid(); a2 uuid := gen_random_uuid(); c1 uuid := gen_random_uuid(); c2 uuid := gen_random_uuid();
  f1 uuid; f2 uuid; f3 uuid; b1 uuid; b2 uuid; b3 uuid;
  r jsonb; res text := ''; n int; v text; v_papel text; v_gestor boolean; v_pausada timestamptz;
begin
  insert into auth.users (id, email) values (a1, a1 || '@t.t'), (a2, a2 || '@t.t'), (c1, c1 || '@t.t'), (c2, c2 || '@t.t');
  insert into public.casas (nome, tipo) values ('F1', 'familia') returning id into f1;
  insert into public.casas (nome, tipo) values ('F2', 'familia') returning id into f2;
  insert into public.casas (nome, tipo) values ('F3', 'familia') returning id into f3;
  -- F1: A1 é o último adulto; C1 (mais antigo) e C2 são filhos.
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir, criado_em) values
    (f1, a1, 'adulto', true, now() - interval '5 days'),
    (f1, c1, 'filho', false, now() - interval '4 days'),
    (f1, c2, 'filho', false, now() - interval '3 days');
  -- F2: A1 é o único gestor; A2 é adulto sem permissão.
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (f2, a1, 'adulto', true), (f2, a2, 'adulto', false);
  -- F3: só A1.
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (f3, a1, 'adulto', true);

  insert into public.conexoes_bancarias (casa_id, pluggy_item_id, apelido) values (f1, 'item-f1', 'B1') returning id into b1;
  insert into public.conexoes_bancarias (casa_id, pluggy_item_id, apelido) values (f2, 'item-f2', 'B2') returning id into b2;
  insert into public.conexoes_bancarias (casa_id, pluggy_item_id, apelido) values (f3, 'item-f3', 'B3') returning id into b3;
  insert into public.consentimentos (user_id, tipo, versao, origem, conexao_id) values
    (a1, 'open_finance', 'v', 'conexao_bancaria', b1), (a1, 'open_finance', 'v', 'conexao_bancaria', b2);
  insert into public.consentimentos (user_id, tipo, versao, origem, responsavel_id) values (c1, 'responsavel_menor', 'v', 'cadastro_filho', a1);

  -- Cofre: F1 só A1 tem chave; F2 A1 e A2 têm (quem recebe a chave precisa ter o cofre pessoal criado).
  insert into public.cofre_perfis (user_id, kdf, salt, vk_mestra, vk_recuperacao, chave_publica, chave_privada_env) values
    (a1, '{}'::jsonb, repeat('x', 20), repeat('x', 40), repeat('x', 40), repeat('x', 40), repeat('x', 40)),
    (a2, '{}'::jsonb, repeat('x', 20), repeat('x', 40), repeat('x', 40), repeat('x', 40), repeat('x', 40));
  insert into public.cofre_chave_casa (casa_id, user_id, de_chave_publica, formato, envelope) values
    (f1, a1, repeat('x', 40), 1, repeat('x', 40)), (f2, a1, repeat('x', 40), 1, repeat('x', 40)), (f2, a2, repeat('x', 40), 1, repeat('x', 40));
  insert into public.cofre_itens (id, casa_id, criado_por, formato, iv, blob, versao) values
    (gen_random_uuid(), f1, a1, 1, repeat('x', 12), 'x', 1), (gen_random_uuid(), f2, a1, 1, repeat('x', 12), 'x', 1), (gen_random_uuid(), f2, a2, 1, repeat('x', 12), 'x', 1);

  insert into public.casa_registro (casa_id, ator_id, alvo_id, alvo_nome, acao) values (f2, a2, a1, 'Fulano', 'deu_permissao');
  insert into public.casa_convites (casa_id, criado_por, codigo_hash, nome, expira_em) values (f2, a1, repeat('a', 64), 'Convidado', now() + interval '1 day');

  -- Um filho não pode pedir.
  begin
    perform public.excluir_conta_executar(c2, false);
    res := res || 'bloqueia_filho=FALHOU ';
  exception when others then res := res || 'bloqueia_filho=ok ';
  end;

  r := public.excluir_conta_executar(a1, false);

  select papel, pode_gerir into v_papel, v_gestor from public.casa_membros where casa_id = f1 and user_id = c1;
  res := res || 'passagem_ao_filho=' || case when v_papel = 'adulto' and v_gestor then 'ok' else 'FALHOU' end || ' ';
  select papel into v_papel from public.casa_membros where casa_id = f1 and user_id = c2;
  res := res || 'promoveu_mais_antigo=' || case when v_papel = 'filho' then 'ok' else 'FALHOU' end || ' ';
  select pode_gerir into v_gestor from public.casa_membros where casa_id = f2 and user_id = a2;
  res := res || 'gestor_ao_outro_adulto=' || case when v_gestor then 'ok' else 'FALHOU' end || ' ';
  res := res || 'familia_sem_ninguem_apagada=' || case when not exists (select 1 from public.casas where id = f3) and (r ->> 'familias_apagadas')::int = 1 and r -> 'itens_pluggy' ? 'item-f3' then 'ok' else 'FALHOU' end || ' ';

  select count(*) into n from public.cofre_itens where casa_id = f2;
  res := res || 'cofre_so_itens_dos_que_ficam=' || case when n = 1 and exists (select 1 from public.cofre_itens where casa_id = f2 and criado_por = a2) then 'ok' else 'FALHOU' end || ' ';
  select count(*) into n from public.cofre_itens where casa_id = f1;
  res := res || 'cofre_sem_chave_apaga_tudo=' || case when n = 0 then 'ok' else 'FALHOU' end || ' ';
  res := res || 'aviso_sem_nome=' || case when exists (select 1 from public.cofre_avisos_saida where casa_id = f2 and nome is null) then 'ok' else 'FALHOU' end || ' ';

  select leitura_pausada_em into v_pausada from public.conexoes_bancarias where id = b1;
  res := res || 'bancos_pausados_na_passagem=' || case when v_pausada is not null
    and not exists (select 1 from public.consentimentos where conexao_id = b1 and revogado_em is null)
    and not exists (select 1 from public.consentimentos where tipo = 'responsavel_menor' and user_id = c1 and revogado_em is null) then 'ok' else 'FALHOU' end || ' ';
  select leitura_pausada_em into v_pausada from public.conexoes_bancarias where id = b2;
  res := res || 'manter_bancos_nao_pausa=' || case when v_pausada is null then 'ok(manteve, como pedido)' else 'FALHOU' end || ' ';

  res := res || 'anonimizou_registro=' || case when exists (select 1 from public.casa_registro where casa_id = f2 and alvo_nome = 'Ex-membro' and alvo_id is null) then 'ok' else 'FALHOU' end || ' ';
  res := res || 'convite_nao_usado_saiu=' || case when not exists (select 1 from public.casa_convites where casa_id = f2) then 'ok' else 'FALHOU' end || ' ';

  -- Quem não é a chave de serviço não executa.
  begin
    execute 'set local role authenticated';
    perform public.excluir_conta_executar(a2, false);
    res := res || 'so_servico_executa=FALHOU ';
  exception when others then res := res || 'so_servico_executa=ok ';
  end;
  execute 'reset role';

  raise exception 'RESULTADO % (erro de propósito: desfaz tudo)', res;
end $$;
