# Passagem: Análises com soluções (14/12/2026)

Complementa `passagem-analises.md`. **Status: PR 1 (regras do Levia) pronta; PR 2 (leitura do Muse devolvida ao Levia) ainda não começou e exige migration (só com "pode aplicar").**

## Pedido do Célio (14/12)
O Muse, ao avaliar os e-mails, achou a CAUSA de um problema (sitemap sem www) e disse o que fazer. A aba Análises deve entregar esse tipo de "solução": causa + o que fazer, em cards no estilo escuro da Home.

## Decisões do Célio (14/12)
- Tipos de solução: causa do mês negativo, gastos suspeitos, plano para fechar o mês e alerta antes de acontecer.
- Cada achado termina em um **botão que leva à tela onde se resolve** (não muda dado).
- **Desenho em duas camadas:** (1) regras do Levia, sempre ligadas; (2) "Leitura do Muse": o Muse lê os fatos pelas rotas que já existem, raciocina e **devolve** achados ao Levia, que valida e guarda. Aparece direto, com selo "via Muse" (é só leitura, não muda dado). Só a mais recente fica, por até 7 dias, sem histórico.
- Visual: cards de achado (número grande, causas com barra, botão).
- Ordem: regras primeiro, causa do mês e alerta de ritmo.

## PR 1 (feita, sem migration)
- `lib/analises/analise.ts`: `Solucao`, `causaDoMesNegativo`, `alertasDeRitmo`, `montarSolucoes`; campo novo `solucoes` em `Analise` (**só na tela**: a rota do Muse monta campo a campo e não leva, com teste).
- **Causa do mês negativo** (sobra < 0 e caixa conhecido): até 3 causas, a maior primeiro, a renda sempre na frente. (a) renda que ainda não entrou: entrou menos de 50% (`RENDA_ATRASADA_ATE`) do que entrou no mês anterior inteiro; (b) fatura do cartão que pesa 25% ou mais do que saiu (`PESO_DA_FATURA`), dita "em aberto" ou "já foi paga"; (c) categoria que mais subiu contra o mês anterior (diferença de pelo menos R$ 50). A ação segue a causa principal: Renda, Cartão ou Mês.
- **Alerta de ritmo:** a partir do dia 7 (`DIA_MINIMO_DO_RITMO`), gasto por dia até hoje; se o teto passa de 100% num dia que ainda vem, avisa o dia ("por volta do dia 18"). Urgente quando faltam 3 dias ou menos (`RITMO_URGENTE_EM_DIAS`). Teto já estourado não entra (já é ponto de atenção). No máximo 3, o mais próximo primeiro. Ação: Orçamentos.
- `services/analises-leitor.ts` passou a ler também o caixa do mês anterior (`entrouNoMesAnterior`) e a mandar `caixa` (entrou, saiu, fatura, faturaAberta).
- Tela: `components/AbasDasAnalises.tsx` (`CartaoDeSolucao`, `ROTA_DA_SOLUCAO`). Os cards ficam no alto da aba Atenção; os avisos de sempre vêm abaixo. A aba abre em Atenção quando há urgência ou solução; o número da aba soma os dois.
- Constantes de limite no topo de `analise.ts`, para ajustar sem mexer na regra.

## O que ainda não existe (PR 2 em diante)
- **Gastos suspeitos** (cobrança repetida, assinatura esquecida, valor fora do padrão) e **plano para fechar o mês** (quanto dá por dia): regras do Levia, próximas PRs.
- **Leitura do Muse devolvida ao Levia:** o Levia não chama o Muse; o Muse só entrega o que o Célio pedir ("analise meu mês e mande para o Levia"). Seria uma rota nova de escrita (escopo `agenda`, como os pedidos), com tabela nova (migration), validação rígida (texto simples, tamanhos, destino só de uma lista fixa, categoria que exista), selo "via Muse", um aviso no celular e retenção de 7 dias. Os números dos cards continuam vindo das regras do Levia; do Muse vem a explicação e a sugestão. Entra em `lgpd-inventario.md` (nova tabela). **Migration só com "pode aplicar".**
- Saldo das contas contra a fatura que vence ("a fatura vence dia X e o saldo é R$ 83,98") ainda não entra: o leitor da análise não lê o saldo.

## Testes
`lib/analises/analise.test.ts`, `components/PainelAnalises.test.tsx`, `lib/muse/analise.test.ts`, `services/analises-leitor.test.ts`. Suíte: 449 arquivos, 4439 testes; eslint limpo; tsc só com o erro antigo de `app/layout.tsx`.

## Conferir no celular (homologação)
Abrir `/analises` com o mês negativo e ver o card "Por que faltam R$ …", as causas e o botão; conferir os valores contra Mês, Cartão e Renda.
