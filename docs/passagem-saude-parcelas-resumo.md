# Passagem: Saúde e Parcelas sem redundância

Continuação de `passagem-mes-resumo.md` (resumo na aba, detalhe em tela própria).

## O que mudou
- **Saúde, "Ritmo do mês"**: saiu o "X% da renda" (o topo já mostra Renda, Gasto e quanto ainda dá). Ficam a barra e a projeção do fim do mês.
- **Saúde, "Orçamento por categoria"**: mostra 3 (antes 5); "Ver todos os orçamentos" leva a `/contas/orcamentos`.
- **Saúde, "Peso do cartão"**: saiu o valor da fatura (está na aba Cartão); fica o % da renda e as parcelas futuras.
- **Parcelas que chegam (Previsão de mês futuro)**: mostra as 3 maiores com "Ver todas as N parcelas", que leva a `/contas/cartao?mes=AAAA-MM` (lista inteira no `PainelCartaoPrevisto`, que não mudou). `ListaParcelas` ganhou as props opcionais `limite` e `verTodas`.
- **Aba Pagar**: sem mudança (topo = totais, lista = contas; não repetem).

## Testes
`PainelSaude.test.tsx` e `PainelPrevisao.test.tsx` (3 orçamentos, ritmo e cartão sem repetição, parcelas 3 + link).

## Próxima conversa
Conferir no celular nos dois temas. Se o Célio quiser, levantar Investimentos, Extrato e Orçamentos.
