-- Levia: pedido de alteração do filho (docs/passagem-compromissos-dos-filhos.md, PR 5).
-- NÃO APLICADA ainda: só vai para a homologação com um "pode aplicar" explícito.
--
-- O que muda no banco:
--   TABELA EXISTENTE ALTERADA: quadro_pedidos ganha três colunas. Nenhuma tabela nova, nenhuma função existente muda e nenhum dado é lido ou mexido.
--     tipo         'novo' (o pedido de sempre: um compromisso novo), 'mudar' ou 'cancelar' (alteração de um compromisso que já existe).
--                  Padrão 'novo': todos os pedidos que já existem continuam exatamente como são.
--     alvo_id      o compromisso a que o pedido de alteração se refere. Vira nulo se o compromisso for apagado (o pedido continua e não quebra).
--     alvo_titulo  o título do compromisso na hora do pedido, para o pedido continuar legível mesmo depois de apagado ou editado.
--   Um gatilho confere, na criação de um pedido de alteração, que o compromisso é da mesma casa, que o filho é um dos filhos dele e que os pais
--   liberaram os compromissos na ficha dele (filho_fichas.compromissos_liberados).
--
-- Regra que NÃO muda: o pedido só sai de "aberto" quando TODOS os adultos viram e responderam. Aprovar um pedido de alteração NÃO altera nem apaga o
-- compromisso: os adultos editam ou apagam como hoje. O compromisso criado a partir do pedido (aprovado) só existe para o tipo 'novo'.
--
-- Proteção: as políticas de leitura de quadro_pedidos não mudam (o filho lê só os dele, adulto lê os da casa, tablet nunca). Gravação só pelo servidor.
-- Some junto com a casa ou com o filho (on delete cascade já existente). Privacidade: o título do compromisso do filho (dado de menor, às vezes de saúde)
-- fica no pedido; entra na exportação/exclusão como o resto do pedido (já coberto) e no inventário de LGPD (PR 6).

alter table public.quadro_pedidos
  add column tipo text not null default 'novo' check (tipo in ('novo', 'mudar', 'cancelar')),
  add column alvo_id uuid references public.quadro_compromissos (id) on delete set null,
  add column alvo_titulo text check (alvo_titulo is null or char_length(alvo_titulo) between 1 and 80);

-- 'novo' não aponta para compromisso nenhum; alteração sempre guarda o título do que se quer alterar.
alter table public.quadro_pedidos
  add constraint quadro_pedidos_alteracao_check check (
    (tipo = 'novo' and alvo_id is null and alvo_titulo is null)
    or (tipo in ('mudar', 'cancelar') and alvo_titulo is not null)
  );

create index quadro_pedidos_alvo_idx on public.quadro_pedidos (alvo_id) where alvo_id is not null;

-- Só na criação: o compromisso é da mesma casa, é um dos compromissos DESTE filho e a ficha dele tem os compromissos liberados.
create function public.quadro_pedidos_alvo_confere()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.tipo = 'novo' then
    return new;
  end if;
  if new.alvo_id is null then
    raise exception 'Pedido de alteração precisa apontar para um compromisso' using errcode = '23514';
  end if;
  perform 1
    from public.quadro_compromissos c
    join public.quadro_compromisso_filhos f on f.compromisso_id = c.id and f.casa_id = c.casa_id
    join public.filho_fichas ficha on ficha.casa_id = f.casa_id and ficha.user_id = f.filho_id
   where c.id = new.alvo_id
     and c.casa_id = new.casa_id
     and f.filho_id = new.filho_id
     and ficha.compromissos_liberados;
  if not found then
    raise exception 'O compromisso não é deste filho ou os pais ainda não liberaram os compromissos dele' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.quadro_pedidos_alvo_confere() from public, anon, authenticated;

create trigger quadro_pedidos_alvo_confere
  before insert on public.quadro_pedidos
  for each row execute function public.quadro_pedidos_alvo_confere();
