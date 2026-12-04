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

## PR 1 (feito): Saúde reorganizada — `feat/saude-reorganizada`
- `components/PainelSaude.tsx` reescrito: ordem topo → Orçamento por categoria (top 5, selo "N em alerta" / "Tudo certo", link "Ver todos os orçamentos (N)") → Ritmo do mês compacto → Outras leituras → Conferência → aviso de rodapé.
- `avaliarSaude` e o loader `ContasSaude` **não mudaram**; os dados e a ordenação (maior % primeiro) já vinham prontos.
- `components/PainelSaude.test.tsx`: novos testes "Saúde reorganizada" (limite de 5 e "Ver todos", "Tudo certo", orçamento antes do ritmo, card único de leituras, ritmo compacto, "Saiba mais").
- Conferido: lint, tipos, 1767 testes (213 arquivos) e build ok.

## PR 2 (falta): Conferência em tela própria
1. Rota `app/contas/conferencia/page.tsx` + loader (reaproveitar o cálculo hoje em `ContasSaude`: `conferirLancamentos(transacoes, diaDeHoje())`) + `PainelConferencia` com `CardConferencia`.
2. Tirar `CardConferencia` e a prop `alertas` do `PainelSaude`.
3. Ponto de aviso na aba Saúde em `BarraAbas` (prop `marcas`, como a da aba Cartão em `BarraAbasContas`) quando houver alertas; contador no ⋮ da Saúde ("Conferir lançamentos (N)", via `lib/menu-lev.ts`).
4. Atualizar `modulos.md` (seção 6) e os testes (`PainelSaude.test.tsx`, `BarraAbas.test.tsx`, teste da nova tela).
5. Decidir na hora: se o item entra também no ⋮ das outras abas de Contas (sem contador) ou só no da Saúde.

## Para o Célio olhar
- Abrir a Saúde no celular (preview da Vercel ou homologação), no tema claro e no escuro: ver se os 5 orçamentos em alerta, a linha de ritmo e o card "Outras leituras" estão claros. O desenho só foi verificado por testes, não por foto.
