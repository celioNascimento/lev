# Passagem: aba Mês sem redundância

Continuação de `passagem-cartao-compras.md` (mesma ideia: resumo na aba, detalhe em tela própria).

## O que mudou
- **"Como chegamos nisso" virou o card "Resultado do mês"**: uma linha Sobrou/Faltou com o valor, a situação da fatura e a regra "o cartão conta no mês em que a fatura vence, nunca no da compra". Entrou, Saiu da conta e Fatura saíram (as fichas do topo já mostram).
- **"Onde o dinheiro foi"** mostra as 5 maiores categorias; **"De onde veio o dinheiro"** mostra as 3 maiores. Quando há mais, aparece o link "Ver todas as N categorias/entradas".
- **Tela própria** `/contas/categorias-do-mes?mes=AAAA-MM`: todos os gastos e todas as entradas, com troca de mês e link "Voltar ao mês". Implementada pela prop `tela="categorias"` de `ContasDoMes`/`PainelMes`.
- "Para revisar" continua na aba (é ação). Home "Como está o mês" e `PainelPrevisao` (mês futuro) não mudaram.

## Testes
`components/PainelMes.test.tsx` (resultado do mês, 5/3 + links, tela de categorias). Suíte: 449 arquivos, 4422 testes; eslint limpo; tsc só com o erro antigo de `app/layout.tsx`.

## Próxima conversa
Levantar redundâncias das abas Saúde e Pagar (com aprovação do Célio antes do código) e decidir se "Parcelas futuras" ganha tela própria. Conferir no celular, nos dois temas.
