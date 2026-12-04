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
- "Ver prévia" mostra um exemplo escrito de cada bloco, não o bloco com dados reais.
- Desligar "O que pede atenção" é permitido (decisão do Célio): vencimentos podem ficar invisíveis na home (o ponto das abas de Contas continua).
- Ainda não há blocos de módulos (Veículos, Lista de compras...). Entram no PR seguinte, com a prévia de cada um definida com o Célio.
- Pendente: qual é o "bloco fixo" que o Célio quer no topo (hoje o candidato é "Falta pagar").
