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

## Como a PR 2 funciona (o pedido do Claude)
- **Ferramenta `propor_valor_da_conta`** (`lib/mcp/ferramentas.ts`, tipo pedido, só com a conexão de leitura e escrita): `id` (o `conta:<uuid>:<AAAA-MM>` de
  `ver_contas_a_pagar`), `valor` (número em reais) e `alcance` (`mes` ou `conta`, obrigatório). A leitura `ver_contas_a_pagar` passa a trazer `valorDaConta`
  (o estimado), além de `valor` (o do mês). O Muse lê o mesmo campo, mas não ganha o pedido.
- **Regra pura (`lib/muse/conta-valor-pedidos.ts`):** `validarFormaDoPedidoDeValor` (campos, id, valor com até 2 casas, alcance); `resolverPedidoDeValor`
  (no `mes`, a mesma regra de "Valor deste mês"; avulsa só com `conta`; mesmo valor de hoje é recusado) e `pedidoDeValorGuardado` (confere de novo o que o banco guardou).
- **Ao propor (`proporValorDaConta`, `services/muse-pedidos.ts`):** a conta é lida presa à casa de quem pede (`contaDaCasa` em `services/muse-pedidos-repo.ts`, chave de serviço
  com filtro da casa, com os valores de cada mês e se o mês foi pago). Conta de outra casa ou que não existe responde "não encontrei esta conta". O pedido guarda a conta,
  o mês (só no `mes`), o alcance, o novo valor, o nome da conta e o **valor que valia** (`valor_anterior`). Mesmos limites dos outros pedidos (24 h, 5 pendentes, 10 por hora)
  e o mesmo "pedido igual" (mesma conta, mês, alcance e valor).
- **Ao confirmar (`prepararPedidoDeValor`, `services/muse-decisoes.ts`):** com a sessão do dono, na casa Família. Se a conta sumiu, se o mês foi pago ou se o valor que vale hoje
  não é mais o `valor_anterior` (alguém mudou a conta depois do pedido), não aplica e pede para recusar. `mes` grava por `definirValorDoMes`; `conta` muda só o estimado
  por `editarContaAPagar` (nome e categoria ficam).
- **Tela (Pedidos para confirmar):** "Mudar o valor do mês" ou "Mudar o valor estimado", o nome da conta, "Só janeiro de 2027" ou "Todos os meses sem valor próprio" e
  "De R$ 280,00 para R$ 236,55", com o selo "via Claude". Sem aviso no celular, como os outros pedidos do Claude.
- **Banco:** migration `20261228180000_mcp_pedidos_valor_conta` (muse_pedidos ganha `conta_id`, `competencia`, `alcance` e `valor_anterior`; a ação nova só vem do Claude) e
  teste `supabase/tests/rls_mcp_pedidos_valor_conta.sql`. Só vai ao Supabase com o "pode aplicar" do Célio. Antes dela, a ferramenta responde com erro e nada mais muda
  (os leitores de pedido usam `*`, então os pedidos de sempre seguem iguais).

## Ficou de fora
- Ajustar o valor de um mês já pago (vale o valor real do pagamento; corrigir é desmarcar e pagar de novo).
- Conta avulsa (tem um mês só: o valor é o da conta, em Editar conta).
- Valor do mês para a fatura do cartão (já vem do próprio cartão).
- Mudar o vencimento por pedido (decisão do Célio) e o pedido de valor pelo Muse.
