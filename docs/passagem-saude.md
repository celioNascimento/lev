# Passagem — aba Saúde reorganizada

Estado em 2026-12-04 (manhã). Leia antes `docs/modulos.md` (seções 6, 14 e 17) e `docs/arquitetura.md`.

## Por que
O Célio achou a aba Saúde (`/contas/saude`) desorganizada. Na conversa de 04/12 ele apontou quatro incômodos: lista de orçamentos longa, informação repetida (o trio do topo e o card "Ritmo do mês"), Conferência misturada com as leituras de saúde e falta de ordem/hierarquia (todos os cards com o mesmo peso).

## Decisões (respondidas pelo Célio, 04/12)
- **Primeiro olhar:** orçamentos em alerta logo abaixo do topo.
- **Orçamentos:** só os 5 com maior % usada, com "Ver todos" para a tela Orçamentos. Sem nenhum em alerta, mostra os 5 mesmo assim (os que estão perto ou acima do teto ganham destaque de cor).
- **Ritmo do mês:** vira linha compacta (barra + percentual + projeção do fim do mês); o trio do topo fica.
- **Reserva de emergência e Peso do cartão:** juntos num card "Outras leituras", com o número em destaque e uma frase curta; a explicação longa da reserva fica em "Saiba mais".
- **Conferência:** sai da Saúde e vira tela própria; a Saúde avisa com um ponto na aba (igual ao da aba Cartão) e um contador no ⋮ ("Conferir lançamentos (N)").
- **Entrega:** dois PRs, sem migration, teste visual em homologação.

## PR 1 (feito, mesclado #166): Saúde reorganizada — `feat/saude-reorganizada`
- `components/PainelSaude.tsx` reescrito: ordem topo → Orçamento por categoria (top 5, selo "N em alerta" / "Tudo certo", link "Ver todos os orçamentos (N)") → Ritmo do mês compacto → Outras leituras → aviso de rodapé.
- `avaliarSaude` e o loader `ContasSaude` **não mudaram**; os dados e a ordenação (maior % primeiro) já vinham prontos.
- Testes novos em `PainelSaude.test.tsx` ("Saúde reorganizada").

## PR 2 (feito, aguardando revisão): Conferência em tela própria — `feat/conferencia-tela-propria`
- Rota `app/contas/conferencia/page.tsx`, loader `components/ContasConferencia.tsx`, desenho `components/PainelConferencia.tsx` (seta de voltar para a Saúde + `CardConferencia`).
- `services/conferencia.ts` (`alertasDeConferencia(db)`): lê os últimos 3 meses de lançamentos e aplica `conferirLancamentos`. A regra pura **não mudou**.
- `PainelSaude` perdeu o `CardConferencia` e a prop `alertas`; recebe `conferir: number` e o ⋮ ganha "Conferir lançamentos (N)" (sem número quando N = 0). `ContasSaude` passa `conferirLancamentos(...).length`.
- Ponto na aba Saúde: `BarraAbasContas` ganhou `marcaDaSaude` (mesma proteção das outras marcas: se a consulta falhar, a barra aparece sem ponto).
- Decisão de escopo: o item "Conferir lançamentos" fica **só no ⋮ da Saúde** (não entrou no ⋮ geral de Contas nem em Configurações).
- Testes: `PainelConferencia.test.tsx`, `services/conferencia.test.ts`, `BarraAbasContas.test.tsx`, `BarraAbas.test.tsx` (ponto na Saúde), `PainelSaude.test.tsx` ("Conferência fora da Saúde").
- Conferido: lint, tipos, 1778 testes (216 arquivos) e build ok.

## Para o Célio olhar (homologação, celular, tema claro e escuro)
- Saúde: os 5 orçamentos em alerta, a linha de ritmo e o card "Outras leituras". O desenho só foi verificado por testes, não por foto.
- Conferência: o ponto dourado na aba Saúde aparece quando há itens; o ⋮ da Saúde mostra "Conferir lançamentos (N)" e abre a tela nova.
- **Custo a observar:** o ponto da Saúde lê os lançamentos dos últimos 3 meses em toda tela de Contas. Se a navegação ficar mais lenta, o próximo passo é guardar a contagem em cache curto (ou calcular só ao abrir a Saúde).
- A observação que tira um item da lista continua sendo escrita na compra (extrato ou cartão); os itens da tela de Conferência ainda não são links para a compra (ideia para depois).
