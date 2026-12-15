# Levia – passagem: visual mais elegante e moderno, tema escuro primeiro (14/12/2026)

Complementa `modulos.md` (seção 34) e `passagem-home-atencao.md` (a Home e seus blocos).

**Status (14/12): desenho aprovado pelo Célio. Etapas 1 (base + Home + bloco "Como está o mês") e 2 (abas de Contas, #314) mescladas; etapa 3 (Projetos, Veículos, Quadro, Configurações, #315) mesclada; etapa 4 (tema claro, #316) mesclada; etapa 5 (compactar, #317) mesclada; etapa 6 (compactar mais, #318) mesclada; etapa 7 (card do mês igual aos outros, #319) mesclada; etapa 8 (Quadro compacto, #320) mesclada. Redundâncias e telas próprias: ver `passagem-cartao-compras.md` (cartão feito e mesclado, #321). Sem migration.**

## Pedido e decisões do Célio (14/12)
- "Dar uma aparência mais elegante, agradável, moderna", sem mudar função. Referências: dois apps de finanças em tema escuro (cards bem arredondados, número grande em destaque, categorias com barra e ícone coloridos).
- **Por onde:** base + Home primeiro; as outras telas (abas de Contas, Projetos, Veículos, Quadro...) em PRs seguintes.
- **Tema:** escuro primeiro; o claro segue depois, com a mesma lógica. O claro entrou na etapa 4.
- **Cores:** mantém a paleta da logo (marinho, azul, dourado); o dourado é o toque de destaque.
- **Gostou de:** cantos bem arredondados, número grande e destaque, barras e gráficos coloridos.
- **Bloco novo "Como está o mês" (opção para compor a Home):** número grande = sobrou, com entrou e gastou; barra colorida e as **3 maiores categorias** (o "Ver mais N grupos" abre a aba Mês); gráfico do **sobrou dos últimos 6 meses** (em vez do acumulado dia a dia, que daria um degrau no pagamento da fatura pela regra do cartão); **desligado no padrão e 1º da lista** em Personalizar; só adultos.

## As 3 primeiras PRs, já mescladas (#310 a #313; independentes, cada uma sai da `main`)
1. **`feat/visual-base-escuro` (só `app/globals.css`):** com a classe `dark`, `--radius-2xl` 24 px e `--radius-xl` 16 px, borda dos cards mais discreta (`--color-zinc-200`), cabeçalho um tom mais fundo e sem sombra nos cards (`:root.dark .shadow-sm`; a sombra do Tailwind v4 fica em `--tw-shadow`, então não dá para trocar por token). O tema claro não muda. Como os cards repetem as mesmas classes em mais de 100 arquivos, o efeito é geral.
2. **`feat/visual-home-escuro`:** ícones em círculo nas listas do Levia (`ListaDeCards`, valem para Configurações e menus), faixa de urgência com ícone dourado, fichas da Home com mais espaço e número maior (`Bloco` em `VisaoGeral.tsx`, que a aba Mês também usa), Projetos ativos com barra mais grossa, "Próximos dias" vazio mais respirado. Vale nos dois temas.
3. **`feat/home-bloco-mes`:** bloco `como-esta-o-mes` (primeiro do `CATALOGO` em `lib/home/blocos.ts`, forma cartão, desligado, só adulto). Regras puras em `lib/home/mes-bloco.ts` (`montarBlocoDoMes`); leitura em `services/home-mes.ts` (`lerBaseDoMes`, `lerBlocoDoMes`; `lerCaixaDoMes` passou a usar a mesma base, sem mudar o resultado); desenho em `components/ComoEstaOMes.tsx` (a partir da etapa 7 segue o tema, como os outros cards); `ComoEstaOMesDaHome` em `components/ResumoDaHome.tsx` (se a leitura falhar, o bloco some e a Home segue). O widget já tinha um bloco só dele com o mesmo id: passou para o catálogo comum (`lib/widget/escolha.ts`; a ordem da lista do widget agora começa por ele). O ícone da categoria (`IconeCategoria`) ficou sempre escuro: no tema escuro saía claro sobre cor clara.
- As contas são as da aba Mês: "gastou" = saiu da conta + fatura do mês (o cartão conta no mês em que a fatura vence/é paga) e as categorias vêm de "onde o dinheiro foi" (pela data da compra), então a soma das categorias pode diferir do "gastou". Presente oculto fica de fora pelo cliente do usuário (RLS), como no resto da Home.
- **Quem já personalizou a Home** recebe o bloco novo no fim da lista, desligado, e sobe com as setas (quem nunca personalizou vê no topo da lista, desligado).
- Regra do projeto: o teste `tests/padrao-visual.test.ts` barra peso acima de semibold, itálico e serifa; o bloco usa `font-semibold`.
- Testes: suíte completa passando em cada branch (4404 nas PRs 1 e 2, 4417 na 3); eslint limpo; `tsc` só com o erro antigo de `app/layout.tsx`.

## Etapa 2: abas de Contas (PR `feat/visual-contas-escuro`)
- As PRs 1 a 3 acima já estão mescladas. Os cards das abas de Contas já saíam de `rounded-2xl p-5`; o ganho foi dar à aba Mês e à Previsão o mesmo desenho do Cartão.
- `LinhaCategoria` ganhou o parâmetro opcional `grupo`: com ele, o `IconeCategoria` (40) vem em círculo à esquerda da linha. Usado em "Onde o dinheiro foi" (`PainelMes`) e na Previsão (`PainelPrevisao`); sem `grupo` a linha é igual à de antes.
- Orçamentos da aba Saúde (`PainelSaude`): ícone da categoria (36) à esquerda de cada teto.
- Barras mais grossas: `BarrasDoMes` `h-1.5` para `h-2` (a do mês passado `h-1` para `h-1.5`), e as barras do `PainelCartao`, `PainelPrevisao` e `PainelSaude` para `h-2`.
- Teste ajustado: `PainelMes.test.tsx` contava todo elemento com `style`; o ícone também tem (em px), então agora só conta larguras em `%`.
- Fica para as próximas PRs: Pagar (já está bom), Projetos, Veículos, Quadro e Configurações; por último o tema claro.
- Testes: suíte completa 449 arquivos/4417 passando; eslint limpo; `tsc` só com o erro antigo de `app/layout.tsx`.

## Etapa 3: Projetos, Veículos, Quadro e Configurações (PR `feat/visual-projetos-escuro`)
- A etapa 2 (#314) está mesclada.
- As listas de Projetos e Veículos, e as telas de Configurações, usam `ListaDeCards`, que já ganhou ícone em círculo e cantos maiores na etapa da Home; o Quadro usa `rounded-2xl` com os tokens da base. Esses herdaram o visual sem mudar código.
- Único ajuste de código: `GastosDoProjeto` (detalhe do projeto) ganhou barra `h-2` por item (azul; vermelha se passou do previsto) e o "Total gasto" com o valor em `text-lg font-semibold`.
- Nada mudou em Veículos além do herdado: o detalhe já usa `ResumoAtencao` e cartões `rounded-2xl p-5`.
- Resta: o tema claro (mesma lógica, só depois que o escuro for aprovado) e conferir no celular os cantos e o contraste do cinza.

## Etapa 4: tema claro (PR `feat/visual-claro`)
- A etapa 3 (#315) está mesclada. As mudanças de componentes das etapas anteriores já valiam nos dois temas; faltava a base.
- Só `app/globals.css`: `--radius-xl` (16 px) e `--radius-2xl` (24 px) passaram de `:root.dark` para `:root`, então os cantos maiores valem no claro também; e, só no claro (`:root:not(.dark) .shadow-sm`), sombra mais larga e suave com um toque do azul da logo no lugar da cinza padrão. O escuro continua sem sombra.
- Não mexi nas cores do claro (fundo, cards, azul e ouro da logo). Se quiser mais contraste entre fundo e card, é o próximo ajuste.
- Testes: 449 arquivos/4417 passando.

## Etapa 5: compactar (PR `feat/visual-compacto`)
- Pedido (14/12, com uma captura de app de finanças como referência): "o nosso está grande demais; ajustar os elementos internos para se acomodarem". Telas apontadas: fichas da Home e da aba Mês, listas de contas e cartões, cards de gráfico e categorias, Quadro da Família. Decisão dele para as fichas: **2 por linha, ícone à esquerda**.
- `Bloco` (`components/VisaoGeral.tsx`, usado na Home, na aba Mês e na Previsão): voltou ao desenho lado a lado, agora compacto: `p-3`, ícone `size-9`, valor `text-base font-semibold`, rótulo ao lado (quebra em 2 linhas, sem "..."). Cuidado: o desenho antigo de ícone em cima existia porque o valor estourava a borda; com `p-3` e `text-base`, "R$ 43.432,49" cabe em 360 px. Valores a partir de milhões podem apertar: conferir no celular.
- Todos os cards `rounded-2xl bg-lev-card p-5` passaram a `p-4` (58 arquivos, só espaçamento).
- Linhas de conta (`ListaContas`): `min-h-12`, ícone `size-9`, faixa Total mais baixa. Linhas de categoria: ícone 32 a 36 px e `py-1.5` em `PainelCartao`, `LinhaCategoria` (Mês e Previsão), `PainelSaude` e `ComoEstaOMes`.
- Quadro da Família: já estava compacto (cards `p-3.5`); os botões `min-h-11` são área de toque e ficaram. Falta uma captura do Quadro com o que está grande para ajustar com precisão.
- Testes: 449 arquivos/4417 passando; eslint limpo.

## Etapa 6: compactar mais, a partir da captura da Home no celular (PR `feat/visual-compacto-2`)
- A #317 está mesclada. A captura do Célio (Home, tema claro, 360 px) mostrou: cantos quase em pílula nas fichas baixas, "Fatura em aberto" quebrando em 3 linhas, faixa de atenção e linhas de lista ainda altas, espaço grande no topo dos cards de lista ("Próximos dias", "Veículos").
- Cantos: `--radius-2xl` 24 para 20 px e `--radius-xl` 16 para 14 px (`app/globals.css`, nos dois temas).
- `Bloco`: `rounded-xl`, `p-2.5`, ícone `size-8`, `gap-2`, `min-h-14`: mais largura para o texto, o rótulo quebra menos.
- `ListaDeCards`: linha `min-h-14 py-1.5`, ícone `size-9` (glifo 18), card `p-2`, título da seção mais colado, valor à direita em `text-sm`. Vale para Próximos dias, Veículos, Projetos, Configurações e menus.
- `FaixaDeUrgencia`: `min-h-14`, `px-3 py-2`, ícone `size-9`.
- Testes: 449 arquivos/4417 passando; eslint limpo.

## Etapa 7: card "Como está o mês" igual aos outros (PR `feat/mes-card-tema`)
- A #318 está mesclada. Capturas do Célio (Home, claro e escuro): o card marinho com degradê "distoa do restante do app" (cor e tamanho). Decisão dele: **igual aos outros cards**, segue o tema.
- `components/ComoEstaOMes.tsx` reescrito: `rounded-2xl bg-lev-card p-4 shadow-sm ring-1 ring-zinc-200` (sem degradê nem cor fixa); número do "sobrou" em `text-3xl` (era `text-5xl`); gráfico mais baixo (`h-10`; mês atual `fill-lev-ouro`, negativo `fill-lev-vermelho`, outros `fill-zinc-300`); barra segmentada `h-2`; linhas de categoria `min-h-12` com ícone 32; link "Ver mais" em `text-lev-destaque`. Texto todo em tokens (`zinc-*`, `lev-verde`, `lev-vermelho`).
- Regra e dados não mudaram (`lib/home/mes-bloco.ts`, `services/home-mes.ts`). Os testes do componente seguem iguais.
- Testes: 449 arquivos/4417 passando; eslint limpo.

## Etapa 8: Quadro da Família, agenda compacta (PR `feat/quadro-compacto`)
- A #319 está mesclada. Captura do Quadro (Agenda, escuro): cada compromisso ocupava mais de meia tela, com muito espaço vazio entre as respostas, a contagem ("1 vão · 0 talvez...") e "Informar custo previsto".
- `QuadroAgenda.tsx`: botões Vou/Talvez/Não vou em `min-h-10 text-sm` (eram `min-h-11 text-base`) e `mt-2`; contagem como `<summary>` de uma linha (`min-h-10`, `mt-1`); `CustoDoCompromisso.tsx`: sem `mt-3`, link `min-h-10`. Editar e Apagar seguem `min-h-11` (área de toque).
- Só espaçamento; nenhuma regra mudou. Testes: 449 arquivos/4417 passando.

## Etapa 9: tela de abertura do app Android no modo escuro (#329, mesclada; só vale quando o APK sair, 15/12)
- Pedido do Célio: a tela de abertura (fundo branco fixo com a logo) também precisa de tema escuro. Decisões dele: **segue o modo escuro do celular** (a abertura roda antes do site e não lê a escolha Claro/Escuro do app; quem usa "Claro" com o celular escuro vê a abertura escura), fundo **#0e0e13** (o `--tema-fundo` do tema escuro, sem salto de cor quando o site aparece) e **a mesma logo** (testada sobre o fundo escuro: dourado e azul destacam, só o marinho da base das letras fica um pouco apagado).
- Recursos Android novos: `android/app/src/main/res/drawable-night/splash.xml` (Android anterior ao 12) e `values-night/styles.xml` com `AppTheme.NoActionBarLaunch` (Android 12+, `windowSplashScreenBackground`). A abertura clara não mudou.
- Cuidado: comentário XML não pode ter `--` (derruba o build do Android).
- Teste: `tests/splash-escuro.test.ts` (fundo escuro = `--tema-fundo` do site, claro segue branco, sem `--` em comentário). Sem migration.
- Conferir no celular: abrir o app com o celular em modo escuro e em modo claro (Android 12+ e, se houver, um aparelho mais antigo).
## Etapa 10: abertura do app instalado pelo navegador (PWA) no escuro (PR `feat/abertura-pwa-escuro`, 15/12)
- Correção de rota: o Célio ainda usa o app **instalado pelo navegador (PWA)**, não o APK; a abertura que ele vê é a que o Chrome gera do manifesto (`app/manifest.ts`: `background_color`, ícone e nome). A etapa 9 (Android/Capacitor) só vale quando o APK sair e não foi mesclada.
- Limite do Chrome: o manifesto só tem uma cor de abertura para os dois temas (o `color_scheme_dark` está no rascunho da especificação, mas o Chrome no Android não o lê). Decisão dele: **escura para todos**, `background_color` `#0e0e13` (o `--tema-fundo` do tema escuro). Quem usa o celular em modo claro também vê a abertura escura antes do site claro aparecer.
- Ícones "any" (`public/icons/icon-192.png` e `icon-512.png`) refeitos só com a vela e fundo transparente (a partir de `public/logo.png`, mesmo tamanho e posição); eram a vela sobre um quadrado branco, que apareceria na abertura escura. O ícone maskable (tela inicial) não mudou. O `sw.js` usa o 192 como ícone de aviso: fica transparente.
- Testes em `app/manifest.test.ts` (fundo da abertura = `--tema-fundo`; ícones "any" em RGBA). Sem migration.
- **Quando chega:** a abertura fica dentro do WebAPK que o Chrome criou na instalação; ele atualiza sozinho em horas ou poucos dias. Para ver na hora: desinstalar e instalar de novo. O nome "Levia" embaixo é desenhado pelo Chrome.
- Conferir no celular: abertura escura sem quadrado branco; barra de baixo e de status do app instalado (o `theme_color` não mudou, mas conferir se a barra de baixo mudou de cor).

## Próxima conversa: eliminar redundâncias e dar telas próprias (14/12, ainda sem código)
- Pedido do Célio: tirar informação repetida (ex.: na aba Cartão, "Gastos por categoria" e "Compras do mês" mostram o mesmo gasto) e levar conteúdo longo para telas próprias (ex.: compras do cartão).
- Regra proposta (a aprovar): cada aba vira um resumo curto (número principal, até 3 itens e "Ver tudo"); listas longas (compras do cartão, extrato, parcelas futuras, "Para revisar") ganham tela própria. Rotas já existentes: `/contas/categoria`, `/contas/extrato`, `/contas/cartao/[id]`.
- Escopo decidido: **só a aba Cartão primeiro**. Passo seguinte: levantar o que a aba mostra hoje (seções: Detalhes do cartão, Já comprometido/Parcelas e compras futuras, Gastos por categoria, Compras do mês, Fatura prevista) e o destino de cada item (fica, tela própria, sai); o Célio aprova a lista antes de qualquer código. Depois, as outras abas (Mês, Previsão, Saúde, Pagar).

## Para o Célio testar (preview da Vercel, tema escuro e claro)
1. Início: cantos maiores, ícones em círculo nas listas, fichas e projetos mais respirados, faixa dourada.
2. Configurações > Personalizar a tela: ligar "Como está o mês"; conferir número, entrou/gastou, categorias, gráfico e o "Ver mais" abrindo a aba Mês. Subir/descer o bloco com as setas.
3. Conferir se algum botão ou campo ficou "redondo demais" com os cantos novos e dizer qual.

## Em aberto
- [ ] Redundâncias e telas próprias das outras abas (Mês, Previsão, Saúde, Pagar): levantamento a aprovar pelo Célio antes do código (ver `passagem-cartao-compras.md`).
- [ ] Texto e contraste: conferir no celular o texto cinza (`zinc-500/600`) sobre os cards escuros.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; "pode empurrar?" antes do push; commits com `Co-Authored-By`.
