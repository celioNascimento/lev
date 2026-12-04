-- Lev: cadastro do filho (docs/passagem-cadastro-da-familia.md, PR 9).
-- O servidor cria o login do filho (e-mail interno, senha provisória) pela API admin e chama esta função, que grava numa
-- transação o perfil, a entrada na família como filho (sem permissão de gerir, sem espaço pessoal) e o registro.
-- Só o servidor chama (chave de serviço), depois de conferir que quem pede é adulto autorizado a gerir a casa.

create function public.filho_cadastrar(p_casa uuid, p_ator uuid, p_user uuid, p_nome text)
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
  insert into public.casa_membros (casa_id, user_id, papel, pode_gerir) values (p_casa, p_user, 'filho', false);
  insert into public.casa_registro (casa_id, ator_id, alvo_id, alvo_nome, acao) values (p_casa, p_ator, p_user, left(btrim(p_nome), 60), 'cadastrou_filho');
end;
$$;

revoke all on function public.filho_cadastrar(uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.filho_cadastrar(uuid, uuid, uuid, text) to service_role;
