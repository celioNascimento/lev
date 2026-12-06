-- Lev: "Esse gasto é de outro mês". A pessoa diz a que mês (AAAA-MM) pertence uma saída da conta corrente, sem mexer na
-- movimentação do banco: gráficos, categorias, orçamentos e previsão usam esse mês; saldo, extrato e Caixa seguem a data real.
-- Reaproveita `ajustes_caixa` (já guarda "escolhas da pessoa sobre o caixa", como o mês do pagamento de fatura), com o tipo novo
-- 'mes_gasto'. Assim ele já é coberto por mover conta de espaço, exportação e pela leitura que respeita lançamento oculto.
-- Não apaga nem reescreve dados: só troca duas restrições `check` por versões que aceitam o tipo novo.
-- As restrições antigas são achadas pelo conteúdo (citam 'mes_fatura'), para não depender do nome que o Postgres gerou.

do $$
declare r record;
begin
  for r in
    select c.conname
      from pg_constraint c
     where c.conrelid = 'public.ajustes_caixa'::regclass
       and c.contype = 'c'
       and pg_get_constraintdef(c.oid) ilike '%mes_fatura%'
  loop
    execute format('alter table public.ajustes_caixa drop constraint %I', r.conname);
  end loop;
end
$$;

alter table public.ajustes_caixa
  add constraint ajustes_caixa_tipo_check check (tipo in ('renda', 'mes_fatura', 'mes_gasto'));

alter table public.ajustes_caixa
  add constraint ajustes_caixa_mes_do_tipo_check check ((tipo in ('mes_fatura', 'mes_gasto')) = (mes is not null));
