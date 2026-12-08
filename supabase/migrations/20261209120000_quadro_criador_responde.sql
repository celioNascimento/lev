-- Lev: Quadro da Família — quem criou o compromisso também responde (decidido pelo Célio em 08/12/2026; docs/passagem-quadro-da-familia.md).
-- Só acrescenta linhas em quadro_convites. Nenhuma tabela, política ou função muda; nenhuma linha existente é alterada ou apagada.
-- Até agora o servidor não convidava o criador, então ele não via os botões Vou / Talvez / Não vou do próprio compromisso.
-- A partir do código novo, o criador já nasce convidado. Esta migration faz o mesmo nos compromissos que já existem:
--  - só para quem criou e ainda é membro da casa do compromisso (adulto; o tablet nunca é convidado);
--  - resposta em branco (a pessoa ainda não respondeu);
--  - repetir é seguro: quem já tem convite fica como está (on conflict do nothing).

insert into public.quadro_convites (casa_id, compromisso_id, user_id)
select c.casa_id, c.id, c.criado_por
  from public.quadro_compromissos c
  join public.casa_membros m on m.casa_id = c.casa_id and m.user_id = c.criado_por
 where c.criado_por is not null
   and m.papel <> 'quadro'
on conflict (compromisso_id, user_id) do nothing;
