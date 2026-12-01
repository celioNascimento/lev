-- Subcategoria opcional numa regra de categoria (ex.: grupo "Casa e contas", sub "Condomínio").
-- Vazia = a compra fica só no grupo. Não mexe em nenhum dado existente.
alter table public.regras_categoria
  add column if not exists sub text check (sub is null or length(btrim(sub)) between 1 and 40);
