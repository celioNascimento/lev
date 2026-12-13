# Levia – passagem: Análises (tela no ☰ e rota do Muse), atualizada em 13/12/2026

Complementa `passagem-muse.md`, `passagem-muse-orcamento.md` e `modulos.md` (seção 33). **Status: código em 3 PRs (cálculo, tela, rota do Muse) + esta documentação. Sem migration, sem dado novo gravado.**

## O que é
Uma análise que o **Levia calcula por regras** (sem IA, sem enviar dado a ninguém), mostrada numa tela própria no ☰ e entregue ao Muse por uma rota de leitura. A mesma conta alimenta os dois (`lerAnaliseDaCasa`, `services/analises-leitor.ts`).

## Decisões do Célio (13/12)
- Quem usa: **eu e o Muse**. Tela própria no ☰. Assuntos: tudo o que o Muse já lê (mês e orçamento, contas a pagar, agenda e família).
- Conteúdo: pontos de atenção, comparativo, próximos dias e frases prontas. **Só regras** (IA fica fora; se um dia entrar, exige decidir qual serviço recebe os dados).
- Pontos confirmados: nome "Análises"; só adulto, espaço Família (como o Muse); comparativo até o **mesmo dia** do mês anterior; teto avisa a partir de **80%** e "passou" acima de 100%; **sem histórico** (sempre a análise de hoje, nada é guardado).

## Regras (lib/analises/analise.ts)
- **Atenção** (urgentes primeiro): sobra do mês negativa; conta atrasada ou que vence hoje; teto estourado (urgente) ou entre 80% e 100% (aviso). Teto de subcategoria aparece como `Categoria › Sub`.
- **Mês contra mês:** gasto por categoria do dia 1 até hoje contra o mês anterior até o mesmo dia (no dia 31 de março compara com 28/02, o mês inteiro). `variacaoPercentual` é nula para categoria sem gasto antes ("novo" na tela). Até 12 linhas, maior diferença em reais primeiro. Corte por dia no fuso de São Paulo (`lib/analises/gastos.ts`).
- **Próximos 7 dias:** contas a vencer (atrasadas ficam só na atenção), compromissos e tarefas com data, ordenados por dia e hora. Lista de compras sem data não entra.
- **Frases:** variação de pelo menos 20% **e** R$ 50 (até 3), categoria nova de pelo menos R$ 50, e uma linha-resumo dos próximos 7 dias. Texto montado por modelo, nunca por IA.

## O que nunca entra
Os mesmos limites do Muse (`passagem-muse.md`): presente oculto, dados de menores, veículos, projetos e investimentos. A análise lê **só pelos leitores do Muse** (`lerContasDoMuse`, `lerAgendaDoMuse`, `orcamentosParaOMuse`, caixa sem presente oculto), então qualquer exclusão futura vale nos dois lados. Só valor agregado por categoria; nenhum lançamento individual.

## Tela (`/analises`)
`app/analises/page.tsx` → `components/TelaAnalises.tsx` (lê a sessão, exige papel adulto, lê pela chave de serviço presa à casa da sessão) → `components/PainelAnalises.tsx` (topo, no servidor) → `components/AbasDasAnalises.tsx` (abas, no cliente). Entrada no ☰ (`MENU_LEV`, `ROTA_ANALISES`). Filho e tablet veem uma mensagem. Módulo `analises` no cabeçalho (sem ações no ⋮).
- **Topo (redesenho de 13/12):** três números (sobra do mês, quantos pedem atenção, gasto contra o mês anterior até o mesmo dia) e a frase principal (`fraseDoTopo`: o ponto urgente; sem urgência, a primeira frase pronta).
- **Abas:** Atenção (abre primeiro se há urgência), Mês × mês (abre primeiro nos outros casos) e Semana; uma por vez, com o número na aba. Nada é relido ao trocar.
- **Atenção:** cada linha leva à tela onde se resolve (`ROTA_DA_ATENCAO`: teto → `/contas/orcamentos`, conta → `/contas/pagar`, sobra → `/contas`).
- **Mês × mês:** barra única por categoria (o gasto de agora) com um traço no ponto do mês anterior; vermelha se passou do traço, verde se não. Filtro por categoria no alto; tocar numa categoria com subcategorias abre o detalhe (`subs`, com "Sem subcategoria" para o que não tem). A barra enche ao abrir; com "reduzir movimento" a animação some.
- **Semana:** agrupada por dia ("Hoje", "Amanhã", "ter 15/12"); conta leva a Pagar.
- O sinal da variação vai escrito ("+ 20%", "− 67%", "novo") e "Urgente" é palavra, não só cor. `subs` e `resumo` só existem na tela: a lista branca do Muse não os leva.

## Rota do Muse (`GET /api/muse/analise`)
Chave de leitura basta; sem parâmetros. Resposta: `{ hoje, mes, mesAnterior, ateODia, atencao[], comparativo[], proximosDias[], frases[{texto}] }`. Lista branca por peça em `lib/muse/lista-branca.ts` (`analise`, `analise-atencao`, `analise-comparativo`, `analise-proximos`, `analise-frases`), montagem em `lib/muse/analise.ts`, documento OpenAPI atualizado. O Muse deve usar o resultado como está e só explicar.

## Balanço semanal no celular (13/12, `feat/balanco-semanal`)
- **O que é:** domingo às 20h de Brasília (`0 23 * * 0` em UTC, `vercel.json`), cada adulto recebe um aviso curto com a análise: gasto até hoje contra o mês anterior, sobra, quantos pontos pedem atenção (e quantos urgentes) e quantas contas e compromissos vêm nos próximos 7 dias. Tocar abre `/analises`. Um balanço novo substitui o anterior (mesma tag).
- **Quem recebe:** adulto de casa de família com o aviso ligado no celular **e** a chave "Resumo da manhã" ligada (sem linha guardada = ligada). **Sem chave nova e sem migration:** a descrição da chave passou a citar o balanço. Se quiser um liga/desliga só do balanço, é uma coluna nova (migration só com "pode aplicar").
- **Privacidade (o aviso passa pelo FCM, fora do Brasil):** só contagens e percentuais; valor em reais só com "Mostrar valores" ligado; nunca título de compromisso, nome de conta, de categoria nem de pessoa. Texto em `lib/analises/balanco.ts`, testado.
- **Uma vez por pessoa e por domingo:** a chave `balanco:AAAA-MM-DD` entra em `avisos_compromissos_enviados` (tabela que já existe, faxina automática). A leitura vem antes da reserva: se falhar, nada fica marcado e uma nova chamada ainda avisa. Uma pessoa com falha não derruba as outras.
- **Código:** `services/avisos-balanco.ts` (regra), `services/avisos-balanco-repo.ts` (leitura pela mesma `lerAnaliseDaCasa`), `app/api/cron/avisar-balanco-semanal/route.ts`.
- **O Muse nesse lado (a conferir na conta do Célio):** a rota `GET /api/muse/analise` já existe. Para o Muse mandar o balanço por iniciativa dele, peça no Muse algo como: "Todo domingo às 20h, leia /api/muse/analise com a chave do Levia e me mande um balanço curto." Isso só funciona se o Muse agendar tarefas (item em aberto em `passagem-muse.md`); sem isso, ele responde quando você perguntar e o aviso do Levia cobre o domingo.

## PRs (1 a 4 já na `main`; o redesenho da tela é o PR `feat/analises-tela-dinamica`)
1. `feat/analises-calculo`: `lib/analises/` + `services/analises-leitor.ts` (+ `export` de `lerBase`).
2. `feat/analises-tela`: inclui o 1; tela e entrada no ☰.
3. `feat/analises-rota-muse`: inclui o 1; rota, lista branca e OpenAPI.
4. `feat/analises-docs`: esta passagem + `modulos.md` e `passagem.md`.
Como 2 e 3 contêm o 1, merge em qualquer ordem; o segundo mostra só o que falta.

## Testes
`lib/analises/*.test.ts`, `services/analises-leitor.test.ts` (leitores mockados), `components/PainelAnalises.test.tsx`, `lib/muse/analise.test.ts`, `lista-branca.test.ts`, `openapi.test.ts`, `lib/menu-lev.test.ts`. Suíte completa na última rodada: 438 arquivos / 4219 testes.

## Falta (do Célio)
- Abrir `/analises` na homologação e conferir os números contra as telas Mês, Orçamentos e Pagar.
- Pedir ao Muse "como está meu mês?" depois de reler o OpenAPI (a rota nova só aparece depois de ele reler o documento).
- Se quiser mexer: limites (80%, 20%/R$ 50), janela de 7 dias ou frases ficam em constantes no topo de `lib/analises/analise.ts`.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar" (aqui não há); sem segredos no chat nem no código; Célio faz o merge; commits com `Co-Authored-By`.
