# Passagem: Análises com soluções (14/12/2026)

Complementa `passagem-analises.md`. **Status: PR 1 (regras do Levia) mesclada (#325). PR 2 (Leitura do Muse devolvida ao Levia) feita em `feat/muse-leitura-analise`; a migration `20261214160000_muse_leituras` está no repositório e NÃO foi aplicada (só com "pode aplicar").**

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

## PR 2: Leitura do Muse (feita; migration ainda não aplicada)
**Decisões do Célio (14/12):** só o dono da chave vê; campos título, causa, o que fazer, tela e urgência (até 5 achados); aviso curto no celular sem valores; seção separada "Leitura do Muse", com data e hora e o aviso de que o Levia não conferiu.
- **Como funciona:** o Levia não chama o Muse. O Célio pede ("analise meu mês e mande para o Levia"); o Muse lê as rotas de leitura, raciocina e faz `POST /api/muse/analise/leitura` (chave com escopo `agenda`). Corpo: `{ "achados": [{ titulo, causa, acao, tela, urgente? }] }`. Resposta 201 `{ ok, achados, expiraEm }`; 400 com `detalhe` fixo. Uma leitura nova **substitui** a anterior; vale 7 dias; sem histórico. Não muda nenhum dado do Levia.
- **Validação (`lib/muse/leitura.ts`, falha fechada):** 1 a 5 achados; título 2 a 80, causa até 280, o que fazer até 200 letras; texto puro (espaços e invisíveis limpos; **link ou endereço de site é recusado**); `tela` só `renda`, `cartao`, `mes`, `orcamentos`, `pagar` ou `saude` (a rota de cada uma fica em `ROTA_DA_LEITURA`); qualquer campo de fora recusa tudo. Quem é a pessoa, a casa e a chave vem da chave autenticada, nunca do corpo.
- **Banco (migration nova, NÃO aplicada):** tabela `muse_leituras` (uma linha por pessoa, `user_id` é a chave primária; `achados` jsonb de 1 a 5; `enviada_em`; `expira_em` até 8 dias; cascata com chave, pessoa e casa). RLS ligado, sem política e sem acesso para anon/authenticated. Teste: `supabase/tests/rls_muse_leituras.sql` (rodar na homologação depois da migration; termina com erro proposital que desfaz tudo).
- **Código:** `services/muse-leitura.ts` (regras, sem banco), `services/muse-leitura-repo.ts` (banco, cliente de serviço; a leitura vencida é apagada ao ler), `app/api/muse/analise/leitura/route.ts`, OpenAPI atualizado (`lib/muse/openapi.ts`), "Meus dados" (`lib/privacidade/exportacao.ts`).
- **Aviso:** `avisoDaLeituraDoMuse` (`lib/muse/avisos.ts`) e `avisarLeituraDoMuse`: "O Muse enviou uma análise: N pontos", só a contagem (nunca título, causa nem valor), só o dono adulto, vale a chave "Contas a pagar"; tag fixa `muse-leitura` (o novo substitui o anterior); leva a `/analises`.
- **Tela:** `TelaAnalises` lê a leitura pela sessão do adulto (`lerLeituraDoMuse`); `components/AbasDasAnalises.tsx` mostra a seção "Leitura do Muse" abaixo das soluções do Levia, na aba Atenção, com "enviada hoje às 14h05", o aviso de que o Levia não conferiu, o texto, "O que fazer" e o botão "Abrir a tela". Falha na leitura nunca derruba a tela.
- **LGPD:** nova tabela com texto vindo da Meta (origem) que pode citar valores e categorias; fica só para o dono por até 7 dias e entra em "Meus dados". Registrar em `lgpd-inventario.md`.

### Para ligar (depois do merge)
1. "Pode aplicar" do Célio para a migration em **homologação**; rodar `rls_muse_leituras.sql`.
2. Gerar uma chave com escopo "Leitura e agenda" (a que já existe serve) e pedir ao Muse que releia o OpenAPI.
3. Pedir ao Muse: "analise meu mês e mande para o Levia"; abrir `/analises` e conferir a seção e o aviso no celular.

## O que ainda não existe
- **Gastos suspeitos** (cobrança repetida, assinatura esquecida, valor fora do padrão) e **plano para fechar o mês** (quanto dá por dia): regras do Levia, próximas PRs.
- Saldo das contas contra a fatura que vence ("a fatura vence dia X e o saldo é R$ 83,98") ainda não entra: o leitor da análise não lê o saldo.

## Testes
`lib/analises/analise.test.ts`, `components/PainelAnalises.test.tsx`, `lib/muse/analise.test.ts`, `services/analises-leitor.test.ts`; da PR 2: `lib/muse/leitura.test.ts`, `services/muse-leitura.test.ts`, `lib/muse/avisos.test.ts`, `services/avisos-muse.test.ts`, `lib/muse/openapi.test.ts`. Suíte: 451 arquivos, 4460 testes; eslint limpo; tsc só com o erro antigo de `app/layout.tsx`.

## Conferir no celular (homologação)
Abrir `/analises` com o mês negativo e ver o card "Por que faltam R$ …", as causas e o botão; conferir os valores contra Mês, Cartão e Renda.

# Análises mais visuais e card "Atenção do mês" na Home (14/12)

Decisões do Célio: o chat do Muse fica curto (instrução pronta para colar); o Levia ganha uma tela mais visual e um card com liga/desliga.

- **Aba Atenção, nova ordem:** número do mês (já no topo da tela), **Tetos no limite** (barras), causas e "o que fazer", avisos, e por último a Leitura do Muse (texto que o Levia não conferiu).
- **Tetos no limite:** `barrasDeTeto` em `lib/analises/analise.ts`; as até **3** categorias mais cheias, só de **80%** para cima (mesma régua dos pontos de atenção); barra vermelha quando passou do teto, âmbar quando está perto; "Ver todos os orçamentos" leva a `/contas/orcamentos`. Campo `barras` só na tela (a lista branca do Muse não leva).
- **Card "Atenção do mês" (bloco `atencao-do-mes`):** só adulto, **desligado de início**; cada pessoa liga em Personalizar (mesmo mecanismo dos outros blocos, **sem migration**: `perfis_pessoa.preferencias.homeBlocos`). Duas linhas: o que o **Levia** calculou (número de pontos como na aba Atenção e a frase mais urgente) e, se houver leitura vigente, a linha do **Muse** com selo "via Muse", contagem, quando foi enviada e o aviso "O Levia não conferiu". O card todo leva a `/analises`. Falha sozinho (sem leitura ou erro, o bloco some ou fica só com a linha do Levia).
- **Fora do widget:** campo `soNaTela` no catálogo; `escolherBlocos` e `blocosDisponiveis` ignoram esses blocos.
- Camadas: `lib/home/atencao-bloco.ts` (puro), `components/CartaoDaAtencaoDoMes.tsx` (desenho), `components/AtencaoDoMesDaHome.tsx` (leitura, mesma da tela Análises), `BlocoDeCartao.tsx`.

## Instrução para colar no Muse
> Quando eu pedir "analise meu mês", leia as rotas de leitura do Levia, ache no máximo 5 pontos e envie por `POST /api/muse/analise/leitura`. Cada ponto leva `titulo` (até 80 letras), `causa` (até 280), `acao` (até 200), `tela` (renda, cartao, mes, orcamentos, pagar ou saude) e `urgente` (sim ou não). Não use links. No chat, responda só 2 frases: quantos pontos enviou e o mais urgente. Sem seções nem listas. O detalhe fica na tela Análises do Levia.

## Próximas PRs de regras
Gastos suspeitos, plano para fechar o mês, saldo das contas × fatura que vence (o leitor ainda não lê saldo).
