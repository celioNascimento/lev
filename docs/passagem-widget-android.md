# Levia – passagem: widget Android na tela inicial (06/12/2026)

Status (09/12): **PRs 1, 1b, 1c, 1d, 2, 3a, 3b, 4 e 5 já estão na `main`** (a 5 e a 1d foram mescladas pelo Célio). **PR 6a** (`feat/widget-push`, servidor do push silencioso) **enviada ao GitHub, ainda sem PR aberta e sem merge**. **As migrations da PR 5 e da 6a foram criadas e NÃO foram aplicadas** (só com o "pode aplicar" do Célio, primeiro na homologação). Próxima: 6b (Android), quando houver projeto Firebase.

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

## PR 3a: pareamento, sessão e leitura (feita localmente, 06/12)
Decisões do Célio: **tela nativa** de pareamento (a senha nunca passa pelo JavaScript do site); **preferências só no aparelho** (a PR 4 não precisa de migration); **tamanhos**: pequeno = faixa + quantos itens pedem atenção; médio = faixa + 3 mais urgentes; grande = faixa + fichas + urgentes + cartões, os que couberem; sessão expirada/revogada mostra "Toque para reconectar".

**Mudança de linguagem:** a lógica está em **Java puro** (pacote `com.celionascimento.levia.widget`), não em Kotlin. Motivo: o ambiente do Claude não baixa dependências (Maven/Google bloqueados) nem tem Android SDK; com Java dá para compilar e **rodar aqui** os testes JUnit da lógica (36 testes). O Kotlin/Compose entraria só se a 3b usar Jetpack Glance (a 3b ficou no widget clássico; confirmado pelo Célio em 09/12).

O que existe:
- `AuthSupabase`: entrar com senha, desafio + verificação do código (TOTP), renovar, sair (`logout?scope=local`). Exige que a sessão final volte como **aal2**; ignora ids de fator estranhos; só `https`.
- `GerenteDeSessao`: único dono da sessão. Uma trava para o processo todo; o token de renovação (uso único) novo é gravado **antes** de qualquer uso; só apaga a sessão quando o servidor diz que acabou (sem rede ou erro 5xx mantém); `renovarSeAindaForEste` evita gastar dois tokens quando duas leituras recebem 401 juntas; `desconectar` apaga o local primeiro e avisa o servidor em seguida.
- `CofreKeystore`: sessão cifrada (AES-256-GCM, chave no Android Keystore, sem backup). Se a chave for invalidada o cofre se esvazia e a pessoa reconecta.
- `ClienteWidget`: lê `/api/widget` (opções espaço/valores/blocos), renova uma vez em 401, trata 403 (conta bloqueada, ex.: tablet), 429, 5xx, rede e versão do contrato maior que a suportada (`VERSAO_SUPORTADA = 1`).
- `PareamentoActivity`: e-mail + senha → código → "Widget conectado" com **Testar leitura** e **Desconectar**. `FLAG_SECURE` (sem captura de tela). No build de homologação aparece um segundo ícone **"Widget HML"** que abre essa tela, para testar antes de o widget existir.
- Testes: `android/app/src/test/.../widget/*Test.java` (rede e cofre falsos). Rodam com `./gradlew testDebugUnitTest` (no Android Studio ou no terminal, dentro de `android/`).
- **Não compilado aqui:** `CofreKeystore`, `Servicos`, `PareamentoActivity`, `build.gradle` e os manifestos dependem do Android SDK. O primeiro build no Android Studio pode apontar erros de compilação: cole-os para eu corrigir.

### Configuração que o Célio faz no computador dele (nada disso vai para o chat nem para o Git)
No arquivo `android/local.properties` (já ignorado pelo Git), duas linhas com os valores do **ambiente de homologação** (os mesmos do `.env.local` do site):
```
levia.supabaseUrl=<NEXT_PUBLIC_SUPABASE_URL>
levia.supabasePublishableKey=<NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY>
```
(ou as variáveis de ambiente `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). A chave é a **publicável**, feita para ir em app; mesmo assim fica fora do código. O endereço do site vem sozinho do `npx cap sync android`. Para produção, trocar pelos valores de produção antes de gerar o app de produção. Depois: `npx cap sync android`, abrir no Android Studio, rodar no celular, tocar no ícone **Widget HML**, entrar e usar **Testar leitura**. Pré-requisito: a rota `/api/widget` (PR 1) já estar na homologação.

## PR 3b: o widget visual (feita localmente, 06/12)
**Decisão (confirmada pelo Célio em 09/12): widget clássico `AppWidgetProvider` + `RemoteViews`, em Java, no lugar do Jetpack Glance.** Motivo: sem Kotlin/Compose, o desenho de cada tamanho fica em `ModeloDoWidget` (Java puro, **54 testes JUnit rodados aqui**) e só a cópia para as RemoteViews fica sem compilar. Dá para migrar para Glance depois sem mexer na lógica (o modelo continua o mesmo).

- `ModeloDoWidget`: decide o que cada tamanho mostra. **Pequeno** = faixa + "N itens pedem atenção". **Médio** = faixa + 3 mais urgentes (sem urgente, os próximos dias). **Grande** = faixa + até 2 fichas + até 4 urgentes + cartões, no máximo 8 linhas. Caminho (`href`) que não começa com `/`, tem `//`, espaço ou barra invertida vira linha sem toque. Erros: sessão expirada = "Toque para conectar" (abre a tela de pareamento); conta bloqueada e versão nova = abre o app; sem rede = mostra o último dado com "Sem conexão · dados de HH:mm".
- **Tamanho = o que o aparelho informa** (a pessoa redimensiona o widget). Ficou assim por ser o jeito natural do Android; a tela de configurações da PR 4 pode sobrepor.
- `FonteDoWidget`: lê o servidor e guarda a última leitura boa **cifrada** (mesmo Keystore, campo `payload`), porque são dados da casa. Sessão encerrada ou conta bloqueada apagam o cache.
- `RenderizadorDoWidget`, `LeviaWidgetProvider`, `AtualizarWidgetWorker`: desenho, receiver e atualização a cada ~15 min (mínimo do Android; pode atrasar em economia de bateria) mais atualização imediata ao conectar/desconectar/adicionar. Toque na linha abre `levia://app/<href>`; toque no resto abre o app.
- Layout `widget_levia.xml` (8 linhas fixas, fundo claro), `levia_widget_info.xml` (4x2 padrão, redimensionável), dependência `androidx.work:work-runtime:2.10.0`.
- A lista de aparelhos com revogação entrou na PR 5 (abaixo). Escolher blocos/ordem/espaço/valores entrou na PR 4 (abaixo).
- **Não compilado aqui:** `RenderizadorDoWidget`, `LeviaWidgetProvider`, `AtualizarWidgetWorker`, layouts, manifesto e `build.gradle`. O primeiro build pode apontar erros; cole-os para eu corrigir.

### Como testar a 3b
1. Faça os passos da 3a (local.properties, `npx cap sync android`, rodar no celular) e conecte pelo ícone **Widget HML**.
2. Segure na tela inicial, **Widgets**, procure **Levia HML** e arraste. Estique e encolha para ver os três tamanhos.
3. Conferir: faixa e itens batem com o "O que pede atenção" do app; tocar numa linha abre o módulo certo; modo avião mostra o último dado com "Sem conexão"; **Desconectar** na tela do pareamento troca o widget por "Toque para conectar".

## PR 4: personalizar o widget (feita localmente, 06/12)
Decisões do Célio: **uma configuração só para todos os widgets do aparelho**; acesso pela **tela do widget (botão "Personalizar") e pelo item "Widget" das Configurações do site** (só aparece dentro do app Android); a **lista de blocos vem do servidor**. As escolhas ficam **só no aparelho** (nenhuma migration, nenhuma tabela nova).

- **Servidor:** `blocosDisponiveis(papel)` (em `lib/widget/escolha.ts`) sai do mesmo catálogo e do mesmo papel que `escolherBlocos`, então tudo o que é oferecido é aceito (teste cobre isso para adulto, filho e tablet). Entra no payload como `disponiveis`, sempre completo (não depende do que a pessoa escolheu). Filho e tablet só recebem Próximos dias, Lista de compras e Próximo compromisso.
- **Site:** `components/WidgetNasConfiguracoes.tsx` (item "Widget da tela inicial", com `hooks/useNoAppAndroid.ts`, que só dá verdadeiro dentro do app) leva a `levia://widget`. Fora do app o item nem aparece.
- **Nativo (Java, 70 testes JUnit rodados aqui):** `PreferenciasDoWidget` (espaço, esconder valores, blocos em ordem, tamanho automático/pequeno/médio/grande; ids e espaço validados; armazenamento estragado vira padrão), `ListaDeBlocos` (ligar/desligar e mover; a escolha **igual ao padrão do catálogo é gravada como "padrão"**, para bloco novo do servidor continuar aparecendo para quem nunca mexeu), `PersonalizarWidgetActivity` (a tela), `CofreSimples` (as preferências não são sigilosas, então sem cifra; a sessão e o cache continuam cifrados).
- **O que muda no widget:** o worker lê o servidor com as escolhas; o tamanho fixado vence o tamanho em que a pessoa esticou o widget. Salvar dispara uma atualização na hora (offline, o widget já redesenha com o novo tamanho usando o último dado).
- **Regras:** pelo menos um bloco precisa ficar ligado (o servidor trata lista vazia como padrão). `levia://widget` não tem BROWSABLE e não recebe parâmetro: página da internet não abre a tela; ela só abre pelo próprio app.
- **Não compilado aqui (Android):** `PersonalizarWidgetActivity`, `CofreSimples`, manifesto. **Também não verificado:** a WebView do Capacitor abrir `levia://widget` ao tocar no link (comportamento esperado: endereço fora do site vira intent). Se não abrir, a alternativa é um plugin do Capacitor; testar no aparelho (Configurações > Widget da tela inicial).

### Como testar a PR 4
1. Com a PR 3b funcionando, rode a homologação com esta PR (o `/api/widget` precisa devolver `disponiveis`).
2. Na tela do widget (ícone **Widget HML**) toque em **Personalizar**; ou, no app, **Configurações > Widget da tela inicial**.
3. Desligue um bloco, mude a ordem, marque **Esconder valores**, escolha **Grande** e salve: o widget deve refletir em instantes. **Voltar ao padrão** limpa tudo.
4. Para conferir o papel: com uma conta de filho (se tiver), a lista só deve ter 3 blocos.

## PR 5: aparelhos do widget e revogação (feita localmente, 09/12)
Decisões do Célio (09/12): **revogar marca e mata a sessão** (a chave de serviço só é usada para apagar essa sessão); lista **só nas Configurações do site**; nome do aparelho **digitado no pareamento** (sugestão: o modelo); **adulto revoga os aparelhos de filho e de outro adulto da família, com aviso**; **limite de 5 por pessoa**; **Desconectar no próprio aparelho remove da lista**; a lista mostra nome, modelo, "conectado em" e "último acesso". **IP: não é guardado nem mostrado** (o Célio topou seguir a recomendação).

- **Migration (CRIADA, NÃO APLICADA): `20261209100000_aparelhos_widget.sql`.** Tabela `aparelhos_widget` (RLS ligado, sem política, só o servidor com a chave de serviço) e função `encerrar_sessao_widget(p_user, p_sessao)` (`security definer`, só `service_role`; apaga uma linha de `auth.sessions` da pessoa informada, o que derruba os tokens de renovação dela em cascata). Não altera nenhuma tabela existente. **Só aplicar com o "pode aplicar" do Célio, primeiro na homologação.** `tests/migrations.test.ts` ganhou a exceção para esse único `delete` e um teste que confere: RLS, sem política, sem IP, função só do servidor.
- **Como funciona:** o token do widget traz o `session_id`, que não muda quando o token é renovado. O pareamento termina com **registrar o aparelho** (`POST /api/widget/aparelho`, antes de guardar a sessão no cofre). Toda leitura do `/api/widget` confere se a sessão está registrada e não revogada; senão responde **403 `aparelho-desconectado`**, o app esquece a sessão e o widget mostra "Toque para conectar". **Sessão criada antes da PR 5 (sem registro) também cai aí: é preciso reconectar uma vez.**
- **Servidor:** `lib/widget/aparelhos.ts` (regras puras: nome, limite, quem revoga, aviso, datas), `services/aparelhos-widget.ts` (+ `-repo.ts`), `app/api/widget/aparelho/route.ts` (`POST` registra, `DELETE` desconecta este aparelho; `/api/widget/aparelho` passa pela barreira de login como o `/api/widget`), `services/widget.ts` (`conferirLoginDoWidget`, usado pela leitura e pelo registro). "Último acesso" só é regravado depois de 10 min.
- **Site:** item **"Aparelhos do widget"** em Configurações > Perfil e segurança (`/seguranca/widget`). Mostra os meus aparelhos e, para adulto, os da família; desconectar pede confirmação ("Sim, desconectar"). Filho e tablet só veem os próprios.
- **Aviso:** quando outra pessoa desconecta o seu aparelho, o aviso ("O aparelho X foi desconectado por Ana") vem na resposta do **próximo registro** e aparece na tela "Widget conectado". Visto uma vez, não repete. Quem desconecta o próprio aparelho não gera aviso e o registro some.
- **Retenção:** aparelho desconectado por outra pessoa fica **30 dias** e é apagado no próprio registro seguinte daquela pessoa (sem cron). Entra na exportação "Meus dados" (sem o id da sessão) e no `docs/lgpd-inventario.md`. A conta apagada leva os aparelhos junto (`on delete cascade`).
- **Nativo (Java):** `PareamentoActivity` ganhou o passo **"Nome deste aparelho"** depois do código; **Desconectar** avisa o servidor antes de apagar o local (sem rede, desconecta só aqui e o aparelho fica na lista do site). `ClienteWidget` (`registrarAparelho`, `removerEsteAparelho`, 403 `aparelho-desconectado`), `GerenteDeSessao.descartar`, erros novos em `ErroDeWidget`. **81 testes JUnit rodados aqui (OK).** **Não compilado aqui:** `PareamentoActivity` (Android SDK).
- **Texto legal (pendente do Célio):** a política de privacidade ainda não cita o "nome e modelo do aparelho do widget". Mudar o texto muda a versão dos documentos (reaceite). Não mexi: decidir junto com a revisão do advogado.

### Como testar a PR 5 (depois de aplicar a migration na homologação)
1. Rode a homologação com esta PR e o app `Widget HML` com o `npx cap sync android`. Se o widget já estava conectado, ele pedirá para conectar de novo (sessão sem registro).
2. Conecte: e-mail, senha, código, **nome do aparelho** (sugestão: modelo). Deve aparecer "Widget conectado".
3. No site (de qualquer navegador): Configurações > **Aparelhos do widget**. O aparelho aparece com nome, modelo e datas.
4. **Desconectar** no site, confirmar. Em até ~15 min (ou ao tocar no widget) ele mostra "Toque para conectar". A conexão antiga não renova mais.
5. Com um adulto e um filho: o adulto vê e desconecta o aparelho do filho; o filho, ao conectar de novo, vê o aviso.
6. Conecte 5 aparelhos (ou crie 5 linhas): o sexto é recusado com a frase do limite.
7. **Desconectar** na tela do widget: o aparelho some da lista do site.

## PR 1d: "Como está o mês" no widget (feita localmente, 09/12; sem migration)
Decisões do Célio (09/12): os **quatro números** do caixa da aba Mês (Entrou, Saiu da conta, Fatura, Sobrou/Faltou); formato de **cartão "Como está o mês · dezembro"**; **desligado** no padrão (a pessoa liga em Personalizar); **mês atual**, no **espaço do widget** (Meu/Família/Tudo).

- **Bloco só do widget:** `BLOCOS_SO_DO_WIDGET` em `lib/widget/escolha.ts` (id `como-esta-o-mes`, só adulto, desligado). **Não entrou no catálogo da tela inicial** (`lib/home/blocos.ts`): a home não ganha bloco novo nem muda a personalização dela. Aparece em `disponiveis`, então a tela Personalizar do app Android já o lista sozinha. Filho e tablet nunca recebem (nem pedindo), e o caixa nem é lido.
- **Leitura:** `services/home-mes.ts` (`lerCaixaDoMes`) faz a mesma conta da aba Mês (`resumoCaixa`, em `components/ContasDoMes.tsx`) com o cliente já filtrado pelo espaço. **A leitura de `ContasDoMes` não foi alterada** (a conta está repetida nos dois lugares; unificar fica para uma limpeza futura, com cuidado por causa da previsão).
- **Cartão:** `lib/widget/mes.ts` (puro). Linhas: Entrou, Saiu da conta, Fatura (com "em aberto" ou "paga"), Sobrou (vira "Faltou", sem sinal, se o mês for negativo). Toque leva a `/contas`. Mês sem nenhum movimento: cartão não aparece. Com valores escondidos o número não sai do servidor ("R$ ••••").
- **Nativo:** nada mudou (o cartão usa o mesmo formato de linhas dos outros).
- **Testes:** `lib/widget/mes.test.ts`, `services/home-mes.test.ts`, e casos novos em `escolha.test.ts` e `services/widget.test.ts`.

### Como testar a PR 1d
1. Na tela Personalizar do widget, ligue **Como está o mês** (grande ou médio) e salve.
2. Confira os quatro valores com o card do caixa na aba Mês (mesmo espaço: Meu/Família/Tudo).
3. **Esconder valores**: o cartão mostra "R$ ••••".
4. Com uma conta de filho: o bloco não aparece na lista.

## PR 6a: push silencioso do widget, lado do servidor (feita localmente, 09/12)
Decisões do Célio (09/12): o push **só atualiza o widget, em silêncio** (nenhuma notificação, nenhum dado vai pelo Google); eventos: **mudou algo que o widget mostra**, **os avisos que o web push já manda** e **aparelho desconectado por outra pessoa**; token **na tabela `aparelhos_widget`**; cobertura **só pontos centrais** (depois, módulo por módulo, em PRs pequenas); trabalho **dividido: 6a servidor agora, 6b Android depois** (o Célio ainda não tem projeto Firebase).

- **Migration (CRIADA, NÃO APLICADA): `20261209110000_aparelhos_widget_fcm.sql`.** Só duas colunas novas em `aparelhos_widget` (`fcm_token`, `fcm_token_em`, token de 20 a 4096 caracteres). Sem política nova: continua só do servidor. **Só aplicar com "pode aplicar", primeiro na homologação, e depois da migration da PR 5** (que já está na main).
- **Registro:** `PATCH /api/widget/aparelho` com `{ "fcmToken": "<token>" }` (ou `null` para tirar). Bearer do widget; exige aparelho ativo; grava só no aparelho **desta sessão e desta pessoa** (nunca um id vindo do pedido). Token fora do formato é recusado (400).
- **Envio:** `services/fcm-envio.ts` fala com o FCM HTTP v1 sem dependência nova (JWT RS256 com `node:crypto`, token de acesso guardado até perto de vencer). Mensagem só de **dados** (`{ tipo: 'atualizar-widget' }`), prioridade alta, validade de 1 h, `collapse_key` (pedidos repetidos viram um). Token morto (404/UNREGISTERED/INVALID_ARGUMENT) é apagado do banco; falha passageira não apaga. O log leva só o código HTTP, nunca o token.
- **Credencial (SEGREDO, só na Vercel):** `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (do JSON da conta de serviço). **Sem elas o push fica desligado** e tudo segue como antes. Só algumas das três: erro de configuração dizendo quais faltam (sem valores) e o push fica desligado.
- **Gatilhos (pontos centrais):** desconectar aparelho pelo site (o aparelho desconectado relê na hora e mostra "Toque para conectar"); crons `avisar-contas`, `avisar-aniversarios`, `sincronizar` e `sincronizar-pendentes` (esse só quando havia pendentes), depois de rodarem com sucesso, pedem a releitura de **todos** os widgets com token. É "melhor esforço": nada disso pode fazer a ação ou o cron falhar. **Fora desta PR:** ligar compras, contas pagas e outros módulos (PRs pequenas depois, usando `pedirAtualizacaoDosWidgets(userIds?)` em `services/widget-push.ts`).
- **Privacidade:** o token sai da exportação "Meus dados" (como o `sessao_id`) e entra no `docs/lgpd-inventario.md`. A política de privacidade ainda não cita o aparelho do widget (pendente, junto com o advogado).
- **Testes:** `lib/widget/push.test.ts`, `services/fcm-envio.test.ts` (inclui conferir a assinatura do JWT com a chave pública), `services/widget-push.test.ts`, casos novos em `app/api/widget/aparelho/route.test.ts`, dos dois crons de aviso e em `tests/migrations.test.ts`.

### O que o Célio faz para ligar (quando quiser; nada disso vai para o chat nem para o Git)
1. Criar um projeto no Firebase (console.firebase.google.com), um para homologação.
2. Configurações do projeto > **Contas de serviço** > gerar chave privada (baixa um JSON).
3. Na Vercel de **homologação** (Settings > Environment Variables): `FIREBASE_PROJECT_ID` = `project_id` do JSON; `FIREBASE_CLIENT_EMAIL` = `client_email`; `FIREBASE_PRIVATE_KEY` = `private_key`. Apagar o JSON do computador depois.
4. Aplicar a migration na homologação (com o "pode aplicar").
5. Para a 6b (Android): no mesmo projeto, adicionar o app Android (`com.celionascimento.levia.hml`) e baixar o `google-services.json` para `android/app/` (já ignorado pelo Git).

### Próximo: PR 6b (Android)
Plugin do Google Services e `firebase-messaging` no Gradle, serviço que recebe a mensagem de dados e dispara a atualização do widget, envio do token pelo `PATCH` depois do pareamento e a cada troca de token, e `DELETE`/`null` ao desconectar. Depende do projeto Firebase e de compilar no Android Studio.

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
`{ versao, geradoEm, hoje, espaco, valoresEscondidos, faixa: {titulo, detalhe} | null, fichas: Ficha[], cartoes: Cartao[], urgentes: Item[], proximos: Item[], escondidos, disponiveis: { id, rotulo, padrao }[] }` (`disponiveis` entrou na PR 4, sem mudar a versão: são os blocos que a pessoa pode escolher, pelo papel dela), com `Item = { id, fonte, titulo, detalhe, quando, tom: 'ruim' | 'atencao' | null, href, dependeDela }` `Ficha = { id, rotulo, valor, tom: 'ruim' | null, href }` e `Cartao = { id, titulo, linhas: { rotulo, descricao | null, valor | null, aviso | null, href | null }[] }` (`id`: `projetos-ativos`, `lista-de-compras`, `veiculos`, `cofre`, `proximo-compromisso`).
Parâmetros: `?espaco=tudo|meu|familia`, `?valores=0` e `?blocos=saldo,fatura,veiculos,proximos-dias,...` (blocos e ordem, os mesmos ids da home; sem o parâmetro vale o padrão do catálogo: fichas, projetos ativos e próximos dias; os módulos vêm desligados, como na home).

## Limites desta PR (ficam para as próximas)
- "Como está o mês": entrou na PR 1d (acima).
- Espaço e "esconder valores" vêm por parâmetro da URL; a tela "Widget" em Configurações (PR 4) passa a guardá-los na conta.
- O pareamento (login único do widget) ainda não existe: é o lado nativo (PR 2/3).

## PRs (um por vez, homologação antes de produção)
1. **Endpoint `/api/widget` + testes** (feita localmente; sem migration).
1b. Fichas do resumo no endpoint (feita localmente).
1c. Blocos em cartão no endpoint (feita localmente).
1d. **"Como está o mês" no endpoint** (feita localmente, 09/12; sem migration; empilhada na PR 5).
2. **Capacitor no repo** (feita localmente: projeto `android/`, link nativo, ícones/nome Levia, homologação com `applicationId` `.hml`) no lugar do TWA.
3. Widget nativo só leitura, com o pareamento (login único senha + código) e WorkManager (~15 min). **Dividida em 3a (pareamento + sessão + leitura, enviada) e 3b (o widget visual, feita localmente em 06/12).**
4. **Personalizar o widget** (feita localmente, 06/12): tela nativa + item "Widget" nas Configurações do site, escolhas **só no aparelho** (**sem migration**: decidido em 06/12).
5. **Lista e revogação de aparelhos do widget** (feita localmente, 09/12; **migration criada e NÃO aplicada**: só com "pode aplicar").
6. Push FCM para atualizar o widget quando algo mudar. **Dividida em 6a (servidor, feita localmente em 09/12; migration criada e NÃO aplicada) e 6b (Android, depende do projeto Firebase).**

## Em aberto
- [x] Troca do TWA por Capacitor aprovada (06/12). O `passagem-mvp-publico.md` do projeto já aponta para este documento; a cópia dele no repo só deve ser atualizada quando a PR 2 do MVP (textos e exclusão pública) for mesclada, para não gerar conflito.
- [ ] `google-services.json` (FCM): já ignorado pelo Git (`android/.gitignore`); definir na PR 6 como o Célio o coloca em `android/app/` na máquina dele.
- [ ] Conferir se o Node 24 no computador do Célio e na Vercel não atrapalha (a Vercel só roda o site; o Node 24 é para o CLI do Capacitor).
- [x] Revogar a sessão exige apagar a linha em `auth.sessions`: feito pela função `encerrar_sessao_widget` (PR 5). **Conferir na homologação** que apagar a sessão derruba mesmo o token de renovação (esperado: sim, `auth.refresh_tokens` apaga em cascata).
- [ ] Texto da política de privacidade sobre o aparelho do widget (muda a versão dos documentos): decidir com o advogado.
- [ ] Célio: testar no aparelho as PRs 3a, 3b, 4 e 5 (passos acima) e colar os erros de compilação, se houver.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; commits com `Co-Authored-By` e `Claude-Session`.
