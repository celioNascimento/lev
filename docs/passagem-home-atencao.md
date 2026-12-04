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
