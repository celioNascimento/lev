-- Lev: mover um investimento (uma aplicação) entre os espaços (família <-> pessoal). Passo 2, parte 4, etapa M3 de docs/passagem-familia.md.
-- Uma função só, com dois modos: p_executar = false só CONTA o que mudaria (prévia); true faz a mudança, tudo ou nada.
-- Chamada apenas pelo servidor (cliente de serviço), depois de conferir que a pessoa é membro dos dois espaços.
--
-- O que acompanha o investimento: o histórico diário (os retratos de saldo) e a categoria que a pessoa deu.
-- Nada se desfaz: não há ligação entre espaços a cortar, e a categoria é só um nome guardado junto da aplicação.
-- A leitura do banco passa a respeitar o espaço do investimento (services/banco-repo.ts), então ele não volta sozinho.
-- Mensagens de erro começam com "LEV:" e já vêm em português para mostrar.

create function public.mover_investimento_de_espaco(p_investimento uuid, p_destino uuid, p_executar boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_origem uuid;
  v_dias int;
  v_categorias int;
begin
  select i.casa_id into v_origem from public.investimentos i where i.id = p_investimento;
  if v_origem is null then
    raise exception 'LEV: Investimento não encontrado.';
  end if;
  if not exists (select 1 from public.casas where id = p_destino) then
    raise exception 'LEV: Espaço de destino não encontrado.';
  end if;
  if v_origem = p_destino then
    raise exception 'LEV: Este investimento já está neste espaço.';
  end if;

  select count(*) into v_dias from public.historico_investimentos where investimento_id = p_investimento;
  select count(*) into v_categorias from public.categoria_investimento where investimento_id = p_investimento;

  if p_executar then
    update public.historico_investimentos set casa_id = p_destino where investimento_id = p_investimento;
    update public.categoria_investimento set casa_id = p_destino where investimento_id = p_investimento;
    update public.investimentos set casa_id = p_destino where id = p_investimento;
  end if;

  return jsonb_build_object(
    'executado', p_executar,
    'dias_historico', v_dias,
    'categorias', v_categorias
  );
end;
$$;

revoke all on function public.mover_investimento_de_espaco(uuid, uuid, boolean) from public, anon, authenticated;
