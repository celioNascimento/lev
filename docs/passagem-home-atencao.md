# Passagem — Tela inicial dinâmica ("O que pede atenção")

## O que é
A tela inicial deixou de ser uma lista fixa de ferramentas (elas ficam só no menu ☰). Agora ela mostra, em cima, **O que pede atenção**: uma lista única, ordenada sozinha por urgência, e embaixo o resumo de sempre (saldos, fatura em aberto, investimentos, projetos, falta pagar).

## Regras (decididas com o Célio)
- **Ordem:** dia mais antigo primeiro (atrasado, hoje, amanhã...). No mesmo dia, o que **depende da pessoa** (responder convite, confirmar fatura, pagar) vem antes; depois a hora; depois título e id (ordem estável).
- **Blocos:** "Hoje" (inclui o atrasado) e "Esta semana" (até hoje + 7 dias). Bloco vazio não aparece.
- **Limite:** 5 itens na tela; "Ver tudo (mais N)" abre o resto e "Ver menos" fecha.
- **Vazio:** card "Tudo em dia".
- **Toque:** cada linha abre a tela da fonte (não resolve ali).
- **Ponto âmbar:** item de hoje ou atrasado que depende da pessoa.

## Fontes
| Fonte | Entra | Depende da pessoa |
|---|---|---|
| Contas a pagar | atrasada (inclusive meses antes), hoje, "em breve" (3 dias) | sim |
| Fatura do cartão | fechou e o total do app não foi confirmado (dia = hoje) | sim |
| Agenda | compromissos dos próximos 7 dias | só convite sem resposta |
| Lembretes | abertos, da pessoa ou da família, atrasados ou da semana | só os da própria pessoa (tablet nunca) |
| Tarefas | as da própria pessoa; adulto vê também tarefa de filho feita aguardando conferência | sim |
| Pedidos | adulto: pedido aberto que não viu/respondeu, ou que pede conversa | sim |
| Veículos e CNH | IPVA, licenciamento, seguro, CNH vencidos ou perto e não pagos | sim |

## Quem vê o quê
- Finanças e veículos: só **adulto**. Filho e tablet veem apenas o que é do Quadro (o banco/RLS segue barrando de verdade). O tablet só lê.
- O Quadro é da casa de família e vale em qualquer espaço (Meu/Família/Tudo). A CNH aparece em Meu e Tudo, nunca só na Família (como em Veículos).
- Cada fonte falha sozinha: se uma tabela não existe no ambiente, só aquela fonte some.

## Suposições a revisar (aparar arestas depois)
- Itens além de 7 dias não aparecem (um IPVA a 20 dias só entra na semana dele).
- Manutenção de veículo por km/tempo **não entra** nesta versão (só vencimentos).
- Não há "dispensar" nem "adiar" item.
- Fatura pendente aparece como "hoje" até ser confirmada.
- Lembretes de outra pessoa da família que não são "da família" não aparecem.

## Camadas
- `lib/home/atencao.ts` — tipos, ordenação, blocos, limite, rótulo do dia (puro).
- `lib/home/fontes.ts` — adaptadores por fonte (puro).
- `components/AtencaoDaHome.tsx` — lê o banco no servidor (cada fonte com `tentar`) e entrega os itens.
- `components/ListaDeAtencao.tsx` — desenho (ListaDeCards) e "Ver tudo".
- `components/AreaProtegida.tsx` — Atenção em cima, HomeResumo embaixo; sem card de ferramentas.

Testes: `lib/home/*.test.ts`, `components/ListaDeAtencao.test.tsx`. Sem migration, sem dados alterados.


---

# Tela inicial em blocos (cada pessoa monta a sua)

## O que é
A tela inicial é uma lista de **blocos**. Cada pessoa liga, desliga e move os blocos na tela **Personalizar a tela inicial** (☰ > Personalizar tela inicial, ou o botão no fim da home). Ex.: o Célio põe "Falta pagar" no topo e a urgência abaixo; a Giselle faz o contrário. A organização é **por pessoa**, igual nos três espaços (Meu, Família, Tudo).

## Blocos (catálogo em `lib/home/blocos.ts`; a ordem do catálogo é o padrão)
| Bloco | Forma | Quem |
|---|---|---|
| O que pede atenção | cartão | todos |
| Saldo das contas | ficha | adulto |
| Fatura em aberto | ficha | adulto |
| Falta pagar | ficha | adulto |
| Investimentos | ficha | adulto |
| Falta nos projetos | ficha | adulto |
| Projetos ativos | cartão | adulto |

- **Ficha** = quadradinho do resumo; fichas vizinhas dividem a mesma grade de 2 colunas. Cartão = largura inteira.
- Filho e tablet só têm "O que pede atenção" (cada papel só enxerga no catálogo o que pode ver; o banco/RLS segue barrando de verdade).
- Bloco novo no catálogo aparece sozinho, ligado, no fim da lista de quem já personalizou.

## Onde fica guardado (SEM migration)
`perfis_pessoa.preferencias.homeBlocos` = lista de `{ id, ligado }`. A tabela já existia, com leitura só da própria pessoa (RLS + 2º fator); a gravação é do servidor, só na linha de quem está logado, e troca só essa chave (o resto das preferências fica como está). Quem ainda não escolheu o nome não tem linha: a tela mostra o padrão e pede o nome antes de salvar.

## Camadas
- `lib/home/blocos.ts` — catálogo, padrão, `resolverDisposicao` (tolerante com lixo/bloco velho), `validarDisposicao`, `alternarBloco`, `moverBloco`, `pecasDaHome` (puro).
- `services/home-disposicao.ts` e `home-disposicao-repo.ts` — ler/salvar/restaurar; leitura nunca derruba a home (cai no padrão).
- `app/personalizar/acoes.ts` — ações do servidor (confere o login, grava só a linha da pessoa).
- `hooks/useDisposicaoDaHome.ts` — estado da tela: cada toque salva; se o servidor recusar, desfaz e mostra o motivo.
- `components/PainelPersonalizarInicio.tsx` (desenho), `PersonalizarInicio.tsx` (leitura no servidor), `app/personalizar/page.tsx`.
- `components/AreaProtegida.tsx` monta a home pelas peças; `ResumoDaHome.tsx` lê só o que os blocos ligados precisam (uma leitura por pedido, mesmo se dois blocos usam o mesmo dado); `ResumoHome.tsx` desenha `FichasDoResumo` e `ProjetosAtivos`.

## Pensando no app (React Native/Expo depois)
`lib/` e `services/` não dependem de React nem de Next: o app reaproveita catálogo, validação e gravação. Só o desenho (`components/`) e as ações do servidor mudam de lugar (viram chamadas de API).

## Suposições a revisar
- Mover é por setas (subir/descer), não arrastando. Arrastar (alça, como no app de referência) fica para depois.
- ~~"Ver prévia" mostra um exemplo escrito~~ Resolvido: ver "Prévia com dados reais" abaixo.
- Desligar "O que pede atenção" é permitido (decisão do Célio): vencimentos podem ficar invisíveis na home (o ponto das abas de Contas continua).
- Blocos de módulos já existem (ver seção própria). Projetos já tem dois blocos ("Falta nos projetos" e "Projetos ativos"), então não precisa de um terceiro.
- Pendente: qual é o "bloco fixo" que o Célio quer no topo (hoje o candidato é "Falta pagar").


---

# Faixa de urgência (substitui o bloco "O que pede atenção")

## Decisão (Célio)
Sem blocos fixos e sem esconder o que é urgente: a urgência sobe para o topo **como uma notificação**, fora da lista de blocos. O que sobra dos próximos dias vira um bloco comum.

## Como funciona
- **Faixa de urgência** (`components/FaixaDeUrgencia.tsx`): fica sempre no topo, **não se move nem se desliga**. Só aparece quando há algo urgente e some quando se resolve (sem "dispensar").
  - Fechada: resumo ("3 coisas pedem atenção" + "1 atrasada · 1 para hoje · 1 para responder"). Ao tocar, abre a lista, a mais urgente primeiro (cards "Hoje" e "Para responder").
- **Urgente** = atrasado, ou de hoje, ou **pede uma resposta agora** (campo `agora` do item): convite sem resposta, fatura do cartão a confirmar, pedido de filho, tarefa de filho para conferir.
- **Bloco "Próximos dias"** (`id: proximos-dias`): o resto dos próximos 7 dias (consulta de amanhã, conta que vence em breve, tarefa, vencimento de veículo, lembrete). Cada pessoa liga, desliga e move; mostra 5 + "Ver tudo". Substitui o antigo bloco `atencao` (preferência salva com o id antigo é ignorada).
- Filho e tablet também veem a faixa (com o que é do Quadro) e o bloco "Próximos dias".

## Interpretação a revisar
"O que depende de mim" **não** virou urgente por si só: conta que vence em 5 dias depende de você, mas não pede resposta agora, então fica em "Próximos dias" até o dia chegar (aí é "hoje"). Só o que exige uma resposta/ação imediata (`agora`) sobe antes da data. Se quiser que conta e vencimento de veículo também subam, é trocar um campo em `lib/home/fontes.ts`.

## Camadas
`lib/home/atencao.ts` (`separarUrgencia`, `ehUrgente`, `descreverFaixa`), `lib/home/fontes.ts` (campo `agora`), `components/AtencaoDaHome.tsx` (`FaixaDaHome` e `ProximosDiasDaHome`, uma leitura por pedido), `FaixaDeUrgencia.tsx`, `ListaDeProximosDias.tsx`.


---

# Blocos de módulos (Lista de compras, Veículos, Cofre de senhas e Próximo compromisso)

## O que é
Quatro blocos de módulos no catálogo, de largura inteira, que mostram uma **prévia do módulo** e levam à tela dele. Entram **desligados** para quem nunca personalizou (campo `padraoLigado` do catálogo): cada pessoa liga o que quer ver, na posição que quiser. Quem já tinha organizado a tela os recebe no fim da lista, também desligados.

| Bloco | Mostra | Quem |
|---|---|---|
| Lista de compras | o que falta comprar (mais antigos primeiro, com quantidade e loja), até 5 + "Ver a lista toda"; vazia: "Nada para comprar" | todos os papéis (é da casa de família, vale em qualquer espaço) |
| Veículos | os veículos ativos, com a mesma linha da lista de Veículos (placa à direita e "N pedem atenção"); quem pede atenção vem primeiro; até 5 + "Ver todos" | adulto |
| Cofre de senhas | **só a contagem** ("12 itens guardados", "Nenhum item guardado ainda."), com atalho para `/cofre`. Nunca senha, usuário nem nome de site. Fora a lixeira; respeita o espaço (Meu/Família/Tudo) | adulto |
| Próximo compromisso | o próximo da agenda da família nos próximos 7 dias: título, dia/hora e local; "Ver a agenda (mais N)" se houver outros; vazio: "Nenhum compromisso". Compromisso de hoje que já terminou não conta; sem hora vale o dia todo. Sem lista de participantes (decisão minha, ver abaixo) | todos os papéis (Quadro vale em qualquer espaço; o banco só entrega o que a pessoa pode ver) |

- Sem veículo ativo (ou sem família no Quadro), o bloco não aparece. Cada bloco falha sozinho.
- A faixa de urgência continua fixa e não é um bloco.

## Camadas
`lib/home/modulos.ts` (prévias, puro), `services/veiculos-atencao.ts` (atenção por veículo, agora compartilhada com a tela de Veículos), `services/cofre-contagem.ts` (só `count`, sem ler conteúdo), `components/ModulosDaHome.tsx` (leitura no servidor), `AreaProtegida.tsx` (`BlocoDeCartao`).

## Como acrescentar um bloco de módulo
1. Entrada no `CATALOGO` (`lib/home/blocos.ts`) com `padraoLigado: false`; 2. função de prévia pura em `lib/home/modulos.ts` + teste; 3. loader em `ModulosDaHome.tsx`; 4. um `case` em `BlocoDeCartao`.

## Cofre: decisões do Célio (04/12)
Prévia só com a contagem; só adultos; o número fica escondido sem o 2º fator. Na prática a tela inicial já exige o 2º fator (`lib/auth/rotas.ts`) e a RLS do cofre também; se a leitura falhar ou a tabela não existir, o bloco mostra só o atalho.

## Próximo compromisso: decisões minhas (o Célio disse "pode seguir", sem responder as perguntas) — a revisar
- Mostra **só 1** compromisso, com "Ver a agenda (mais N)" para o resto (o bloco "Próximos dias" já lista vários).
- Mostra dia, hora e local; **sem participantes** (mantém a prévia curta e evita expor convidados na tela inicial).
- Convite sem resposta continua sendo tratado pela faixa de urgência, não por este bloco.
- Hora de "agora" no fuso de São Paulo (`horaDeAgora` em `ModulosDaHome.tsx`); trocar a regra de "já terminou" é em `secoesDoProximoCompromisso`.

## Próximos módulos
Nenhum pendente: Projetos já é coberto pelos dois blocos de projetos do resumo.

# Prévia com dados reais (tela Personalizar)
Decisões do Célio (04/12): abre **ali mesmo, na lista**; sem dados mostra o **estado vazio real**; respeita o **espaço escolhido** (Meu/Família/Tudo), igual à home.
- "Ver prévia" desenha o **mesmo bloco** da tela inicial, com os dados de agora (`components/PreviaDoBloco.tsx`, no servidor, uma `Suspense` por bloco). `BlocoDeCartao` saiu de `AreaProtegida.tsx` para `components/BlocoDeCartao.tsx` e é usado pelos dois.
- `PersonalizarInicio.tsx` entrega `previas` (id -> bloco pronto) ao `PainelPersonalizarInicio`; sem `previas`, cai no exemplo escrito do catálogo (campo `exemplo`).
- A prévia é `inert` (só para olhar; tocar nela não sai da tela). Se o bloco não desenha nada hoje (ex.: sem veículo), aparece "Hoje este bloco não apareceria: ainda não há nada para mostrar nele." (CSS `peer-empty`).
- Custo: a tela Personalizar lê os dados de todos os blocos do papel da pessoa ao abrir (cada um em streaming, sem travar a tela). Se pesar, trocar por carregar só ao tocar em "Ver prévia".

## Próximo candidato
Projetos. Definir a prévia com o Célio antes de implementar.

# Fontes da faixa de urgência (cada pessoa escolhe)
Decisões minhas (o Célio disse "escolha e continue"; a revisar):
- Na tela Personalizar, seção **"O que entra na faixa de urgência"**: uma chave por fonte (Contas a pagar, Fatura do cartão, Agenda, Lembretes, Tarefas, Pedidos dos filhos, Veículos e CNH). Todas ligadas por padrão; cada papel só vê as fontes que pode ter (filho e tablet: Agenda, Lembretes, Tarefas).
- **Nada fica invisível:** fonte desligada sai da faixa e os itens dela, mesmo atrasados ou de hoje, aparecem no bloco **Próximos dias** (se ele estiver ligado). Convite sem resposta e fatura a confirmar também seguem a regra da fonte.
- Vale só para a faixa; o bloco Próximos dias continua listando tudo.
- **Guardado SEM migration:** `perfis_pessoa.preferencias.homeFaixaFora` = lista das fontes DESLIGADAS (fonte nova nasce ligada; lista vazia apaga a chave). Mesma regra dos blocos: leitura pelo login da pessoa (RLS + 2º fator), gravação pelo servidor só na linha dela, trocando só essa chave (os blocos ficam intactos). Sem nome escolhido: não salva e avisa.
- Camadas: `lib/home/faixa.ts` (catálogo de fontes, validação, `separarComFaixa`, puro), `services/home-faixa.ts` + `home-faixa-repo.ts`, `app/personalizar/acoes.ts` (`salvarFaixaDaHomeAcao`), `hooks/useFaixaDaHome.ts`, `components/PainelFaixaDeUrgencia.tsx`; `AtencaoDaHome.tsx` lê as fontes desligadas uma vez por pedido e usa `separarComFaixa` na faixa e nos Próximos dias.
- A tela inicial ganha 1 leitura a mais (as preferências da pessoa).
- Ainda adiado: arrastar para reordenar os blocos.

