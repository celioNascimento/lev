# Passagem: valor do mês nas contas a pagar (28/12/2026)

## O pedido
O Célio quer que o Claude possa propor o novo valor de uma conta que já existe (ex.: a fatura da Copel de janeiro veio de R$ 236,55 e a conta
"ENERGIA ELÉTRICA" está com R$ 280,00 estimados), com confirmação no Levia, como os outros pedidos do Claude.

Hoje cada conta tem **um só** `valor_estimado`, que vale para todos os meses. O único valor por mês era o do pagamento (`pagamentos_conta.valor_real`),
que só existe depois de pago. Mudar só janeiro era um conceito novo.

## Decisões do Célio (28/12, "todos como sugeriu")
1. **Até onde vale:** cada pedido do Claude escolhe se muda só aquele mês ou o valor estimado da conta (todos os meses sem valor próprio).
2. **No app:** o Célio também ajusta o valor de um mês na tela de contas, sem depender do Claude.
3. **Só o valor:** o vencimento não muda por pedido.
4. **Só o Claude:** o Muse não ganha o pedido por enquanto.

## Plano
- **PR 1 (esta): valor do mês no app.** Migration `20261228170000_contas_valor_do_mes` (tabela nova `contas_a_pagar_valores`, PK conta + mês).
  Teste de acesso `supabase/tests/rls_contas_a_pagar_valores.sql`. Só vai ao Supabase com o "pode aplicar" do Célio.
- **PR 2: o pedido do Claude.** Ferramenta `propor_valor_da_conta` (conta e mês pelo id `conta:<uuid>:<AAAA-MM>` da leitura, novo valor, alcance "mes" ou "conta").
  O pedido mostra "de R$ X para R$ Y" e, na confirmação, não aplica se o valor atual ou a conta mudaram, ou se o mês já foi pago. Traz outra migration em `muse_pedidos`.

## Como a PR 1 funciona
- **Regra pura (`lib/financas/contas-a-pagar.ts`):** `ContaAPagar.valoresDoMes` (mês → valor); `valorNoMes`; `comValoresDoMes` junta os valores às contas.
  A ocorrência do mês passa a trazer `valorEstimado` = valor do mês (o ajustado, se houver; senão o estimado), `valorDaConta` = estimado da conta e `ajustadoNoMes`.
  Somas ("Falta pagar"), avisos no celular, casamento com o extrato, tela inicial e as leituras do Muse e do Claude usam o valor do mês sem mudança nelas.
- **`validarValorDoMes`:** só conta mensal ou anual, mês em que ela vence, ainda não pago, até 12 meses à frente. Valor igual ao estimado = volta ao estimado (apaga o ajuste).
- **Serviço (`services/contas-a-pagar.ts`):** `definirValorDoMes` e `voltarAoEstimado`, presos à casa de quem está logado (`contaDaCasa`). Pagar com o valor em branco usa o valor do mês.
- **Banco (`services/contas-a-pagar-repo.ts`):** `listarValoresDoMes` (sem a tabela, devolve nada e tudo vale o estimado); `listarContasAPagar` já entrega as contas com os valores;
  o cron dos avisos (`services/push-repo.ts`) também. Gravação pela chave de serviço (upsert por conta + mês), como os pagamentos.
- **Tela:** "Opções" da conta ganha **Valor de <mês>** (`components/ValorDoMesConta.tsx`, hook `useValorDoMes`), só para conta mensal ou anual ainda não paga no mês.
  Com valor próprio, a linha diz "· valor do mês", o valor sai sem "~" e aparece **Voltar ao estimado**. "Editar conta" mostra e muda o estimado da conta, nunca o do mês.
- **Espaços:** as duas ações exigem Meu ou Família (`editando`), como editar a conta.
- **Privacidade:** a tabela entra na exportação de dados (`lib/privacidade/exportacao.ts`) e no inventário de LGPD junto com as contas. Some com a conta e com a casa.

## Ficou de fora
- Ajustar o valor de um mês já pago (vale o valor real do pagamento; corrigir é desmarcar e pagar de novo).
- Conta avulsa (tem um mês só: o valor é o da conta, em Editar conta).
- Valor do mês para a fatura do cartão (já vem do próprio cartão).
