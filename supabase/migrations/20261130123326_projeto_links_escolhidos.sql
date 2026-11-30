-- Lev: marca de "opção escolhida" nos links dos itens do projeto (ex.: qual dos dois modelos de piso entra na soma).
-- Só acrescenta uma coluna, com padrão "não escolhido". Nada existente é apagado nem reescrito.
--  - escolhido: a pessoa marcou esta opção para a soma do projeto. Só vale para link que tem preço.
-- A soma das opções escolhidas é separada do previsto (que continua por item e por mês).

alter table public.projeto_item_links
  add column escolhido boolean not null default false;

alter table public.projeto_item_links
  add constraint projeto_item_links_escolhido_com_preco check (not escolhido or preco is not null);
