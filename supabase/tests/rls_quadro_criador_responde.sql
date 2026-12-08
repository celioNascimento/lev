-- Conferência da migration 20261209120000 (criador responde). Rode em HOMOLOGAÇÃO (SQL Editor), DEPOIS de aplicá-la.
-- Só lê dados reais (não insere nada). Esperado:
--   sem_convite_do_criador=0  convites_repetidos=0  tablet_convidado=0
-- Se sem_convite_do_criador for maior que 0, a migration ainda não rodou (ou o criador saiu da casa: nesse caso o número é só deles).

select
  (select count(*)
     from public.quadro_compromissos c
     join public.casa_membros m on m.casa_id = c.casa_id and m.user_id = c.criado_por
    where c.criado_por is not null
      and m.papel <> 'quadro'
      and not exists (select 1 from public.quadro_convites v where v.compromisso_id = c.id and v.user_id = c.criado_por)) as sem_convite_do_criador,
  (select count(*) from (select compromisso_id, user_id from public.quadro_convites group by 1, 2 having count(*) > 1) d) as convites_repetidos,
  (select count(*)
     from public.quadro_convites v
     join public.casa_membros m on m.casa_id = v.casa_id and m.user_id = v.user_id
    where m.papel = 'quadro') as tablet_convidado;
