# Levia – passagem: widget Android na tela inicial (06/12/2026)

Status: **PR 1** (`feat/widget-endpoint`, endpoint + atenção do dia) e **PR 1b** (`feat/widget-resumo`, fichas do resumo) **enviadas**; **PR 1c pronta localmente** (`feat/widget-cartoes`, empilhada nas anteriores: blocos em cartão), aguardando o push autorizado pelo Célio. As três só viram PR no GitHub na ordem 1, 1b, 1c. Nenhuma migration criada nem aplicada.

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
2. Capacitor no repo (projeto `android/`, deep links, ícones/nome Levia, build de homologação com `applicationId` separado) no lugar do TWA.
3. Widget nativo (Kotlin + Jetpack Glance) só leitura, com o pareamento (login único senha + código) e WorkManager (~15 min).
4. Tela "Widget" em Configurações + preferências na conta (**migration só com "pode aplicar"**).
5. Lista e revogação de aparelhos do widget (**migration só com "pode aplicar"**) e esconder valores.
6. Push FCM para atualizar o widget quando algo mudar.

## Em aberto
- [ ] Atualizar o item 5 de `passagem-mvp-publico.md` quando o Célio aprovar a troca por Capacitor.
- [ ] `google-services.json` (FCM): decidir onde guardar, sem segredos no chat nem no código.
- [ ] Revogar a sessão de um aparelho exige apagar a linha em `auth.sessions` (função no banco, via migration) ou usar o fim de sessão pelo servidor: conferir na PR 5.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; commits com `Co-Authored-By` e `Claude-Session`.
