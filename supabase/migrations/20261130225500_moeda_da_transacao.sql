-- Moeda de cada lançamento (compra internacional chega em dólar, ex.: Vercel US$ 20,00).
-- Só acrescenta uma coluna; lançamentos existentes ficam como 'BRL'. Nada é apagado nem alterado.
alter table public.transacoes_bancarias
  add column if not exists moeda text not null default 'BRL';

comment on column public.transacoes_bancarias.moeda is 'Código da moeda do valor (ISO 4217). BRL quando o Pluggy não informa.';
