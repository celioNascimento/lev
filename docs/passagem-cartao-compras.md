# Levia – passagem: compras do cartão em tela própria, sem redundância (14/12/2026)

Complementa `passagem-visual-escuro.md` (as etapas do visual) e a aba Cartão (`modulos.md`).

**Status (14/12): feito e empurrado em PR (`feat/cartao-compras`); sem migration. O Célio olha no preview e diz o que ajustar.**

## Pedido e decisões do Célio
- Pedido: "eliminar as redundâncias" e "alocar conteúdos em telas próprias". Exemplo dele: o card "Cartão: o que está sendo gasto" (aba Mês) repete as compras do cartão; as compras da aba Cartão merecem tela própria.
- Regra geral proposta e aceita: cada aba vira um **resumo curto** (número principal, poucos itens e um "Ver tudo"); lista longa ganha **tela própria**. Escopo desta etapa: **só o cartão**; as outras abas (Mês, Previsão, Saúde, Pagar) ficam para depois, uma por vez, com levantamento aprovado antes do código.
- Decisões: (1) "Gastos por categoria" fica no resumo com as **5 maiores** (cada uma abre a tela de compras já filtrada; mais de 5 mostra "Ver todas as N categorias"); (2) o card da aba Mês vira **linha-resumo com link**; (3) a tela de compras abre com **total, filtro por categoria e a lista por dia**; "Maiores compras" virou um bloco recolhido (opcional).

## O que mudou
- **Rota nova `/contas/cartao/[id]/compras`** (`app/contas/cartao/[id]/compras/page.tsx`): usa o mesmo carregador `ContasDoCartao` com `tela="compras"` (mesmos dados, mês e filtro `?grupo=`).
- **`components/PainelCartao.tsx`** ganhou `tela?: 'resumo' | 'compras'` (padrão `resumo`):
  - `resumo`: confirmar fatura, card do cartão, atalhos, pagamentos, "Já comprometido", "Gastos por categoria" (5) e um botão "Ver as compras da fatura de <mês>" (N compras e total). Sem lista de compras.
  - `compras`: título "Compras do cartão", seletor de mês (rota `<rota>/compras`), link "Voltar ao cartão" (o cabeçalho com troca de mês não tem seta de voltar), filtro por categoria (hambúrguer), "Maiores compras" recolhido e as compras por dia com a edição de sempre (categoria, projeto, veículo, conta a pagar).
  - `filtro()` agora aponta para a tela de compras.
- **`components/AcoesCartao.tsx`**: o atalho "Compras" é um link para a tela nova (era a âncora `#compras`). "Analisar" continua âncora `#analise`.
- **`components/CartaoEmAndamento.tsx`** (aba Mês, mês atual): reescrito como resumo ("Cartão em andamento": total, fecha e vence, aviso de que não entra nos números do mês e o link "Ver as N compras no cartão" para `/contas/cartao?mes=<mês da fatura>`). Sai a lista de 10 compras.
- Quem usa mês futuro no cartão continua vendo `PainelCartaoPrevisto` (não tem compras).

## Testes
- Suíte completa: 449 arquivos/4420 passando; eslint limpo; `tsc` só com o erro antigo de `app/layout.tsx`.
- `PainelCartao.test.tsx`: testes de compras passam `tela="compras"`; novos para o resumo (botão e 5 categorias) e para a tela de compras. `CartaoEmAndamento.test.tsx` e um teste de `PainelMes.test.tsx` reescritos.

## Para o Célio testar (preview, nos dois temas)
1. Contas > Cartão > um cartão: confira que não há lista de compras, só o botão "Ver as compras da fatura" e as 5 categorias.
2. Toque no botão e numa categoria: a tela de compras abre (já filtrada), com mês, hambúrguer de categorias, "Maiores compras" e os dias; "Voltar ao cartão" volta no mesmo mês.
3. Aba Mês (mês atual): o card "Cartão em andamento" é só um resumo com o link.
4. Editar categoria, marcar projeto/veículo e "conta a pagar" numa compra continua funcionando na tela de compras.

## Em aberto
- [ ] Merge da PR do cartão; depois, levantamento da próxima aba (sugestão: Mês e Previsão, que repetem "Como chegamos nisso" e "Onde o dinheiro foi/deve ir").
- [ ] Decidir se "Parcelas futuras" (já comprometido) também ganha tela própria.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; "pode empurrar?" antes do push; commits com `Co-Authored-By`.
