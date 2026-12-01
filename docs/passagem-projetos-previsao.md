# Passagem: Projetos, entrega 3 (previsão)

Branch `feat/projetos-previsao` (partiu da `main` com o PR #119 mesclado, 81138f2). Atualizado em 01/12/2026 (noite).

## Estado
- **Código pronto e verificado:** lint, tipos, 1220 testes (160 arquivos) e build passando. **Não foi visto no celular nem em preview.**
- **Sem migration e sem dados novos.** Não há nada para aplicar na homologação.
- **Ainda não empurrado.** Perguntar "pode empurrar?"; o merge é do Célio.

## Decisões do Célio (01/12)
Por item e nunca negativo; compra sem item não abate; só projetos planejando e andando; só meses futuros (o mês atual é dado real e fica como está). Detalhes em `projetos.md`, "Entrega 3".

## O que foi feito
Ver `modulos.md`, seção 19. Resumo: `projetosDoMes` (regra pura), `projetosParaPrevisao`, `montarPrevisao` com o parâmetro `planejados` (`totalProjetos`, `projetos`), tela da previsão com bloco, linha e lista de projetos, e carga dos projetos em `ContasDoMes` só nos meses futuros.
Efeito colateral combinado com o desenho: `montarPrevisao` agora ignora `foraDaMedia`, então compras de **tags** "fora da média" também saem da média da previsão (antes pesavam nela).

## Pendências
1. Testar à mão com um projeto de verdade em homologação: dar previsto a um item em um mês futuro, ir à aba Mês nesse mês e ver o bloco "Projetos", a linha em "Como chegamos nisso" e a lista; marcar uma compra desse item e ver a falta cair.
2. Conferir um mês futuro com parcela de compra marcada: a parcela continua na fatura e abate do item (não pode somar duas vezes).
3. Se a leitura dos projetos falhar, a previsão segue sem a linha em silêncio (de propósito, como as outras leituras tolerantes). Se isso incomodar, trocar por um aviso na tela.
4. Depois: entrega 4 (etapas e prazos).

## Como retomar
Ler esta doc, `projetos.md`, `modulos.md` (seções 18 e 19) e `arquitetura.md`.
