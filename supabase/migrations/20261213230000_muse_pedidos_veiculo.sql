-- Levia: o Muse propõe km, abastecimento, serviço feito e vencimento pago de um veículo, e o Célio confirma no app
-- (docs/passagem-muse-veiculos-escrita.md, PR 2).
--
-- O que muda no banco (TABELA EXISTENTE ALTERADA: muse_pedidos). Nenhuma tabela nova, nenhuma política nova:
--   1. Seis colunas novas, todas opcionais e nulas nos pedidos que já existem:
--        veiculo_id       o veículo do pedido (cascata: apagar o veículo apaga os pedidos dele);
--        km               km do painel (0 a 2.000.000, como em veiculo_leituras);
--        quantidade       litros ou kWh do abastecimento (maior que 0 e até 1.000);
--        tanque_cheio     se o tanque foi enchido;
--        itens            itens do serviço feito (1 a 12);
--        tipo_vencimento  ipva, licenciamento, seguro ou outro (a CNH não passa pelo Muse).
--      As colunas que já existem servem de base: dia (data do registro, ou a NOVA data do vencimento), valor (opcional, em R$) e
--      titulo (só o nome do vencimento "outro").
--   2. O check de "acao" passa a aceitar 'km', 'abastecimento', 'servico' e 'vencimento'.
--   3. O check que amarra os campos a cada ação é refeito com as quatro ações novas. Os pedidos que já existem continuam válidos.
--   4. Dentro desse mesmo check, cada ação antiga passa a exigir as colunas de veículo nulas (elas só existem nos pedidos de veículo).
-- muse_pedidos segue com RLS ligado, sem política e sem acesso para anon/authenticated (só o servidor lê e grava). A chave do Muse só INSERE
-- o pedido; quem grava no veículo é o app, com a sessão do dono, ao confirmar (PR 3).
--
-- Que o veículo é da MESMA casa do pedido (e está ativo) é conferido pelo servidor ao propor e de novo ao confirmar: o banco não amarra duas casas
-- numa linha só, e a tabela só é gravada pelo servidor.
--
-- Privacidade: apelido do veículo (só pela ligação), km, litros, itens e valor saem da chave do Muse só como pedido pendente (24 h).
-- Retenção: igual aos outros pedidos (decidido ou vencido é apagado em 30 dias pela limpeza que já existe).

-- Os dois checks que falam de "acao" são achados pelo texto da definição, para não depender do nome (como nas migrations anteriores).
do $$
declare r record;
begin
  for r in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.muse_pedidos'::regclass
      and c.contype = 'c'
      and (pg_get_constraintdef(c.oid) ilike '%acao%')
  loop
    execute format('alter table public.muse_pedidos drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.muse_pedidos
  add column veiculo_id uuid references public.veiculos (id) on delete cascade,
  add column km integer check (km is null or km between 0 and 2000000),
  add column quantidade numeric(7, 2) check (quantidade is null or (quantidade > 0 and quantidade <= 1000)),
  add column tanque_cheio boolean,
  add column itens text[] check (itens is null or (cardinality(itens) between 1 and 12 and char_length(array_to_string(itens, ' ')) <= 800)),
  add column tipo_vencimento text check (tipo_vencimento is null or tipo_vencimento in ('ipva', 'licenciamento', 'seguro', 'outro'));

-- A cascata do veículo procura os pedidos por esta coluna.
create index muse_pedidos_veiculo_idx on public.muse_pedidos (veiculo_id) where veiculo_id is not null;

alter table public.muse_pedidos
  add constraint muse_pedidos_acao_check check (acao in ('criar', 'excluir', 'conta', 'gasto', 'plano', 'km', 'abastecimento', 'servico', 'vencimento'));

alter table public.muse_pedidos
  add constraint muse_pedidos_campos_da_acao_check check (
    (
      acao = 'criar'
      and titulo is not null and dia is not null and compromisso_id is null
      and valor is null and grupo is null and sub is null and nota is null
      and veiculo_id is null and km is null and quantidade is null and tanque_cheio is null and itens is null and tipo_vencimento is null
    )
    or (
      acao = 'excluir'
      and compromisso_id is not null and titulo is null and dia is null and hora_inicio is null and hora_fim is null and local is null
      and valor is null and grupo is null and sub is null and nota is null
      and veiculo_id is null and km is null and quantidade is null and tanque_cheio is null and itens is null and tipo_vencimento is null
    )
    or (
      acao = 'conta'
      -- titulo = nome da conta (2 a 30 letras, como em contas a pagar); dia = vencimento.
      and titulo is not null and char_length(titulo) between 2 and 30
      and dia is not null and valor is not null and grupo is not null
      and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null and nota is null
      and veiculo_id is null and km is null and quantidade is null and tanque_cheio is null and itens is null and tipo_vencimento is null
    )
    or (
      acao = 'gasto'
      -- titulo = descrição do gasto (2 a 80 letras); dia = data do gasto; grupo é opcional (sem grupo cai em "Outros" ao confirmar) e a sub só existe com grupo.
      and titulo is not null and char_length(titulo) between 2 and 80
      and dia is not null and valor is not null
      and (sub is null or grupo is not null)
      and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null
      and veiculo_id is null and km is null and quantidade is null and tanque_cheio is null and itens is null and tipo_vencimento is null
    )
    or (
      acao = 'plano'
      -- Compromisso (titulo, dia, hora e local como em 'criar') mais o custo previsto: valor > 0 e a categoria (grupo). Sem subcategoria nem nota.
      and titulo is not null and dia is not null and compromisso_id is null
      and valor is not null and valor > 0 and grupo is not null
      and sub is null and nota is null
      and veiculo_id is null and km is null and quantidade is null and tanque_cheio is null and itens is null and tipo_vencimento is null
    )
    or (
      acao = 'km'
      -- Leitura de km: o veículo, o km e o dia em que foi proposta. Nada de valor, texto nem categoria.
      and veiculo_id is not null and km is not null and dia is not null
      and titulo is null and valor is null and grupo is null and sub is null and nota is null
      and quantidade is null and tanque_cheio is null and itens is null and tipo_vencimento is null
      and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null
    )
    or (
      acao = 'abastecimento'
      -- Abastecimento: veículo, dia, quantidade (litros ou kWh), km e tanque cheio. valor (R$) é opcional; com valor, é maior que zero.
      and veiculo_id is not null and dia is not null and km is not null and quantidade is not null and tanque_cheio is not null
      and (valor is null or valor > 0)
      and titulo is null and grupo is null and sub is null and nota is null and itens is null and tipo_vencimento is null
      and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null
    )
    or (
      acao = 'servico'
      -- Serviço feito: veículo, dia, km e os itens (1 a 12). valor (R$) é opcional; com valor, é maior que zero.
      and veiculo_id is not null and dia is not null and km is not null and itens is not null
      and (valor is null or valor > 0)
      and titulo is null and grupo is null and sub is null and nota is null and quantidade is null and tanque_cheio is null and tipo_vencimento is null
      and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null
    )
    or (
      acao = 'vencimento'
      -- Renovar vencimento: veículo, tipo e a NOVA data (em dia). O nome (em titulo, 2 a 60 letras) só existe no tipo "outro". valor (R$) é opcional.
      and veiculo_id is not null and dia is not null and tipo_vencimento is not null
      and (
        (tipo_vencimento = 'outro' and titulo is not null and char_length(titulo) between 2 and 60)
        or (tipo_vencimento <> 'outro' and titulo is null)
      )
      and (valor is null or valor > 0)
      and grupo is null and sub is null and nota is null and km is null and quantidade is null and tanque_cheio is null and itens is null
      and hora_inicio is null and hora_fim is null and local is null and compromisso_id is null
    )
  );
