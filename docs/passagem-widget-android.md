# Levia – passagem: widget Android na tela inicial (06/12/2026)

Status: **PR 1** (`feat/widget-endpoint`, endpoint + atenção do dia) e **PR 1b** (`feat/widget-resumo`, fichas do resumo) **enviadas**; **PR 1c** (`feat/widget-cartoes`, blocos em cartão) **enviada**; **PR 2 pronta localmente** (`feat/capacitor-android`, empilhada nas anteriores: Capacitor), aguardando o push autorizado pelo Célio. As PRs só viram PR no GitHub na ordem 1, 1b, 1c, 2. Nenhuma migration criada nem aplicada.

## Decisões do Célio (06/12)
- Tipo: **widget na tela inicial do Android** (fora do app).
- Caminho: **sair do TWA e ir de Capacitor já**. Isso muda o item 5 de `passagem-mvp-publico.md` (o `.aab` vem do Capacitor, não do Bubblewrap) e traz o push nativo (FCM), que era o plano B do item 7.
- Conteúdo: **tudo, mas editável**: "O que pede atenção" (faixa de urgência + próximos dias), "Como está o mês" (entrou/gastou/sobrou), fatura do cartão em aberto, lista de compras/tarefas/lembretes.
- Interação: **só mostra**; tocar abre o app (deep link para o módulo certo).
- Privacidade: **valores aparecem** por padrão (tela de início, inclusive bloqueada, se o aparelho permitir).
- Editável pela pessoa: **quais blocos e a ordem**, **espaço (Meu / Família / Tudo)**, **tamanho (pequeno / médio / grande)**, **esconder valores quando quiser**.
- Menores e tablet fixo: o widget **segue as mesmas regras do app** (filho não vê dinheiro; só adulto vê veículos/cofre; conta de tablet não abre o widget).
- Ambiente: Célio tem **Android Studio e celular Android físico**. O ambiente do Claude tem rede restrita: o Claude escreve o código; **o build e o teste no aparelho são do Célio**.
- **Autenticação (decidido em 06/12): opção C.** O widget tem a **sessão própria dele**, criada no pareamento com um login único (senha + código), separada da sessão do app. Mantém o RLS e o segundo fator, e pode ser revogada. **Plano B: opção A** (o lado nativo guarda a sessão do app e é o único a renová-la).

## PR 2: Capacitor no repo (o que existe)
- `capacitor.config.ts` + `capacitor/ambiente.ts` (puro, testado): o app é uma **casca nativa que abre o site** (`server.url`); o site continua sendo a única tela. Homologação (padrão) abre `lev-mocha.vercel.app`. Produção **exige** `LEVIA_AMBIENTE=producao` e `LEVIA_URL_PRODUCAO=https://...` (sem padrão de propósito: o comando falha em vez de sair um app apontando para o ambiente errado). Só o host do site navega dentro do app; qualquer outro endereço abre no navegador do aparelho.
- `android/` (gerado pelo Capacitor 9.1): build **debug = homologação** (`applicationId` `.hml`, nome "Levia HML", versão `-hml`), **release = produção** (`com.celionascimento.levia`, "Levia"). `targetSdk` explícito (37), `minSdk` 26.
- Ícones adaptativos e antigos e tela de abertura gerados da marca do Levia (`public/icons`, `public/logo.png`). Sem backup na nuvem nem transferência entre aparelhos (o app guarda dados financeiros e a sessão).
- Link nativo `levia://app/<caminho do site>` (filtro de intenção no manifesto): é por onde o widget abre o módulo certo. `lib/native/link.ts` (puro, testado) só aceita caminho dentro do site (recusa outro esquema/host, `//`, `..` inclusive codificado, barra invertida, controle e `/api/`); `lib/native/app.ts` (ponte do Capacitor, carregada só dentro do app), `hooks/useLinkNativo.ts` e `components/LinkNativo.tsx` (montado no layout) navegam com o `router`. No navegador comum nada disso faz nada.
- `android/.gitignore` ignora `app/google-services.json` (FCM): a configuração fica só na máquina de quem compila.
- Testes automatizados: `capacitor/ambiente.test.ts`, `lib/native/link.test.ts`, `hooks/useLinkNativo.test.tsx`; o `next build` passa. **O app Android em si não foi compilado nem aberto**: o ambiente do Claude não tem Android SDK. Quem compila é o Célio (passo a passo abaixo).

### Como compilar e testar (no computador do Célio)
1. **Node 24 ou mais novo** (o CLI do Capacitor recusa versões menores) e `npm install`.
2. `npx cap sync android` (homologação, padrão). Para produção: `LEVIA_AMBIENTE=producao LEVIA_URL_PRODUCAO=https://endereco-definitivo npx cap sync android`. **Rode o `sync` sempre antes de compilar**: ele copia a configuração para dentro do app (o arquivo copiado não vai para o Git).
3. Abrir a pasta `android/` no Android Studio (ou `npx cap open android`), esperar o Gradle sincronizar e rodar no celular (variante debug = "Levia HML").
4. Conferir: abre o login do Levia; o app não pisca branco/azul demais na abertura; links externos abrem no navegador; o ícone e o nome estão certos.

### O que muda por sair do TWA (a conferir)
- **Aviso (push):** o web push de hoje **não funciona dentro do app Capacitor** (WebView). Só volta com o FCM nativo (PR 6). Quem usa o PWA/navegador continua com o web push.
- **Play Store:** app que é só um site embutido pode ser recusado por "funcionalidade mínima"; o widget e o FCM nativos são o que dá substância ao app. Vale mencionar no texto da loja.
- **Cobrança:** a Digital Goods API do TWA não existe aqui; o Play Billing passará por plugin nativo (afeta a futura PR de cobrança).
- **Digital Asset Links** (`assetlinks.json`) deixam de ser necessários para o pacote; o link `levia://` não depende de domínio. Links `https://` do site abrindo o app (App Links) ficam para quando o domínio definitivo existir.

## Por que não "token de dispositivo com chave de serviço"
O banco (RLS) só libera dados para sessão com senha + código (aal2). Um token sem código só leria pela chave de serviço, que ignora o RLS: as regras de quem vê o quê (papel, Meu/Família, presente oculto) teriam de ser refeitas à mão e um erro viraria vazamento. Conferido na documentação do Supabase: cada login cria uma sessão independente (o usuário pode ter várias, em vários aparelhos), cada uma com o próprio token de renovação, de uso único. Por isso o widget com sessão própria não derruba a do app.

## Estado do código (PR 1 e 1b)
- `services/home-itens.ts` (novo): a leitura de "o que pede atenção" saiu de `components/AtencaoDaHome.tsx` e agora recebe os clientes do banco, o usuário, o espaço e o dia. A tela inicial e o widget usam a **mesma** leitura. O componente só escolhe os clientes pelo login dos cookies.
- `lib/widget/payload.ts` (novo, puro): monta o JSON do widget (faixa, urgentes, próximos, rótulo do dia, tom, limite de 10 por lista) e esconde valores em reais ("R$ ••••").
- `lib/widget/requisicao.ts` (novo, puro): lê `Authorization: Bearer`, o nível (aal) do token e as opções `?espaco=tudo|meu|familia` e `?valores=0`.
- `services/widget.ts` (novo): confere o token com o Supabase (`getUser`), aplica **a mesma decisão de acesso do app** (`decidirRota('/')` com o estado da conta: bloqueia só senha sem código, tablet, senha provisória, termos sem aceitar e exclusão agendada) e monta o payload com RLS.
- `app/api/widget/route.ts` (novo): `GET /api/widget`; 401 `sem-login`, 403 `acesso-bloqueado`, 500 `falha-interna`; sempre `Cache-Control: no-store`.
- `lib/auth/rotas.ts`: `/api/widget` (caminho exato) passa pela barreira de login, porque o widget não tem cookies; a rota se protege sozinha.

- **PR 1b:** `services/home-resumo.ts` (novo) concentra a leitura dos números do resumo (saldo, fatura em aberto, investimentos, falta pagar, falta nos projetos), que saiu de `components/ResumoDaHome.tsx`; a home e o widget usam a mesma leitura. `lib/home/fichas.ts` guarda os tipos das fichas; `lib/widget/fichas.ts` (puro) escolhe quais fichas e em que ordem (padrão do catálogo, só o que o papel vê) e as formata. Com valores escondidos, o número **nem sai do servidor** ("R$ ••••").

- **PR 1c:** `services/home-modulos.ts` (novo) concentra a leitura dos blocos de módulos (lista de compras, veículos, cofre, próximo compromisso), que saiu de `components/ModulosDaHome.tsx`; `horaDeAgora` foi para `lib/home/modulos.ts`. `lib/widget/escolha.ts` (puro) decide os blocos do widget a partir do catálogo da home (padrão = os que vêm ligados; pedido = lista dada, só o que o papel vê); `lib/widget/cartoes.ts` (puro) converte as seções da home e os projetos ativos em cartões. Cada cartão falha sozinho. "Próximos dias" só vai se estiver na escolha; a faixa de urgência vai sempre.

### Contrato (versão 1)
`{ versao, geradoEm, hoje, espaco, valoresEscondidos, faixa: {titulo, detalhe} | null, fichas: Ficha[], cartoes: Cartao[], urgentes: Item[], proximos: Item[], escondidos }`, com `Item = { id, fonte, titulo, detalhe, quando, tom: 'ruim' | 'atencao' | null, href, dependeDela }` `Ficha = { id, rotulo, valor, tom: 'ruim' | null, href }` e `Cartao = { id, titulo, linhas: { rotulo, descricao | null, valor | null, aviso | null, href | null }[] }` (`id`: `projetos-ativos`, `lista-de-compras`, `veiculos`, `cofre`, `proximo-compromisso`).
Parâmetros: `?espaco=tudo|meu|familia`, `?valores=0` e `?blocos=saldo,fatura,veiculos,proximos-dias,...` (blocos e ordem, os mesmos ids da home; sem o parâmetro vale o padrão do catálogo: fichas, projetos ativos e próximos dias; os módulos vêm desligados, como na home).

## Limites desta PR (ficam para as próximas)
- "Como está o mês" (entrou/gastou/sobrou) ainda não está no widget: não é um bloco da home dinâmica (é da aba Mês). **Pergunta para o Célio:** quer no widget? Se sim, vira a PR 1d.
- Espaço e "esconder valores" vêm por parâmetro da URL; a tela "Widget" em Configurações (PR 4) passa a guardá-los na conta.
- O pareamento (login único do widget) ainda não existe: é o lado nativo (PR 2/3).

## PRs (um por vez, homologação antes de produção)
1. **Endpoint `/api/widget` + testes** (feita localmente; sem migration).
1b. Fichas do resumo no endpoint (feita localmente).
1c. Blocos em cartão no endpoint (feita localmente).
1d. (opcional, se o Célio quiser) "Como está o mês" no endpoint.
2. **Capacitor no repo** (feita localmente: projeto `android/`, link nativo, ícones/nome Levia, homologação com `applicationId` `.hml`) no lugar do TWA.
3. Widget nativo (Kotlin + Jetpack Glance) só leitura, com o pareamento (login único senha + código) e WorkManager (~15 min).
4. Tela "Widget" em Configurações + preferências na conta (**migration só com "pode aplicar"**).
5. Lista e revogação de aparelhos do widget (**migration só com "pode aplicar"**) e esconder valores.
6. Push FCM para atualizar o widget quando algo mudar.

## Em aberto
- [x] Troca do TWA por Capacitor aprovada (06/12). O `passagem-mvp-publico.md` do projeto já aponta para este documento; a cópia dele no repo só deve ser atualizada quando a PR 2 do MVP (textos e exclusão pública) for mesclada, para não gerar conflito.
- [ ] `google-services.json` (FCM): já ignorado pelo Git (`android/.gitignore`); definir na PR 6 como o Célio o coloca em `android/app/` na máquina dele.
- [ ] Conferir se o Node 24 no computador do Célio e na Vercel não atrapalha (a Vercel só roda o site; o Node 24 é para o CLI do Capacitor).
- [ ] Revogar a sessão de um aparelho exige apagar a linha em `auth.sessions` (função no banco, via migration) ou usar o fim de sessão pelo servidor: conferir na PR 5.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; commits com `Co-Authored-By` e `Claude-Session`.
