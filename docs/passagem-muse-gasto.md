# Levia – passagem: Muse propõe gasto (13/12/2026)

Complementa `passagem-muse.md` (leitura), `passagem-muse-agenda.md` (compromissos) e `passagem-muse-orcamento.md` (conta a pagar proposta). **Status (13/12): PRs 1 a 4 feitas e empurradas (`feat/muse-gasto`, `feat/muse-gasto-rota`, `feat/muse-gasto-confirmar`, `feat/muse-gasto-docs`; o Célio faz o merge, nesta ordem). Migration `muse_pedidos_gasto` aplicada na homologação, com `supabase/tests/rls_muse_pedidos_gasto.sql` rodado (todas as linhas como esperado). Falta o teste real no Muse e no celular.**

## Ideia
A 2ª etapa prevista em `passagem-muse.md`: o Muse **propõe** um gasto e ele só entra no Levia depois que o Célio confirma no app. Escrita nunca é direta. Mesmo fluxo do pedido de conta a pagar (PR 4 do orçamento).

## Decisões do Célio (13/12)
- **Entra como gasto manual (dinheiro/débito)**, no espaço Família. Não mexe na fatura do cartão (cartão fica de fora desta etapa).
- **Campos que o Muse informa:** descrição e valor (obrigatórios), categoria e subcategoria, data do gasto e nota livre.
  - Categoria (grupo e, se vier, sub) tem de existir no Levia, como na conta proposta.
  - Data: padrão hoje; aceita até **7 dias para trás**; data futura é recusada.
  - Nota: texto livre (até 200 letras), vem do Muse e fica só no Levia para o dono ver.
- **Duplicidade:** não bloqueia. O card de confirmação mostra "Parece já lançado" quando há gasto manual ou saída de extrato com mesmo valor e até 3 dias de diferença; o Célio decide confirmar ou recusar (recomendação aceita).
- **Sem teto de valor** por pedido; o card mostra o valor em destaque e o Célio confere ao confirmar.
- **Chave:** reaproveita o escopo "Leitura e agenda". Chave que já existe com esse escopo passa a poder propor gasto, sem gerar outra.
- **Confirmação:** só confirma ou recusa (sem editar). Para mudar, recusa e o Muse pede de novo. Pedido vale 24 h. Só o dono da chave, adulto com 2º fator, confirma.

## Reaproveita (sem decidir de novo)
- Limites compartilhados com compromissos e conta: 5 pendentes e 10 pedidos por hora por chave.
- Faixa na home e lista em Configurações > Muse.
- Aviso no celular "Muse propõe": valor só com "Mostrar valores" ligado; reaproveita a chave existente.
- Casa e pessoa vêm sempre da chave autenticada, nunca do corpo do pedido; qualquer campo extra = 400, com detalhe fixo.

## Rota e dados
- `POST /api/muse/agenda/pedidos-gasto` (chave com escopo `agenda`). Corpo: `descricao` (2 a 80 letras), `valor` (**número** em reais, até 2 casas, > 0), `data` (AAAA-MM-DD, opcional), `grupo`, `sub` (opcional, exige `grupo`), `nota` (opcional, até 200). Resposta: o pedido (lista branca `pedido`, que ganhou `nota`), 201 ao criar, 200 se já existe um igual pendente.
- `muse_pedidos` (migration `20261213200000_muse_pedidos_gasto`): coluna nova `nota`; `acao` aceita `gasto`; o check que amarra os campos à ação foi refeito (gasto: descrição em `titulo` de 2 a 80 letras, data em `dia`, `valor` obrigatório, `sub` só com `grupo`, sem hora, local nem compromisso; nos outros pedidos `nota` é nula). Segue com RLS ligado, sem política, só o servidor lê e grava.
- Confirmar cria o gasto manual pelo mesmo serviço do app (`criarLancamento`), com a sessão do Célio, sempre na Família e só se a casa da sessão for a do pedido. Se criar falha, o pedido volta a pendente.

## Como ficou no código (conferido)
- **Nota:** o lançamento manual já tinha nota. O pedido guarda a nota na coluna nova e ela vai para a nota do gasto ao confirmar.
- **Subcategoria:** `services/manual.ts` (`criarLancamento`) passou a aceitar `sub` (guarda na regra da compra). Sem `sub`, o comportamento é o de antes. Sub sem categoria é recusada.
- **Conta do gasto:** a mesma regra do gasto em dinheiro das contas a pagar: `contaDinheiro` (a primeira conta manual corrente da Família; se não há, nasce "Dinheiro"). O Muse não escolhe a conta.
- **Categoria:** sem `grupo` o gasto entra em "Outros" (padrão do lançamento manual). Com `grupo`, ele tem de existir no Levia; `sub` só com `grupo`.
- **Data:** hoje por padrão; até 7 dias atrás ao propor; ao confirmar a janela é de 8 dias (o pedido vale 24 h).
- **Pedido igual pendente** (mesma descrição, valor, data, categoria e nota) devolve o existente (200) em vez de criar outro.
- **Duplicidade:** `services/muse-gastos-repo.ts` lê `transacoes_bancarias` da casa com o cliente do **usuário** (RLS), então lançamento escondido dele (presente oculto) nunca entra na conta nem revela um presente. Só conta gasto de verdade (saída de conta corrente e compra de cartão); mesmo valor em centavos, até 3 dias para os dois lados. Falha de leitura = sem alerta. O alerta aparece em destaque no card (`PedidoNaTela.alerta`) e o botão Confirmar continua ativo.
- **Aviso no celular:** "Muse propõe gasto: Pipoca, 11/12" (valor só com "Mostrar valores"; nunca nota nem categoria). Mesma chave "Contas a pagar", mesmo dono e adulto das outras.
- **Código:** regras puras `lib/muse/gasto-pedidos.ts`; proposta `proporGasto` em `services/muse-pedidos.ts`; confirmação em `services/muse-decisoes.ts` (`confirmarPedidoDoMuse` agora recebe também o repositório de lançamentos manuais); rota `app/api/muse/agenda/pedidos-gasto`; OpenAPI e lista branca atualizados; tela `components/PedidosDoMuse.tsx`; LGPD (`lgpd-inventario.md`: `muse_pedidos` e a Meta como origem de dado).

## PRs (empilhadas; Célio faz o merge na ordem)
1. **Feita** `feat/muse-gasto`: regras puras `lib/muse/gasto-pedidos.ts` (validação, data, categoria, duplicidade) com testes.
2. **Feita** `feat/muse-gasto-rota`: migration (aplicada na homologação), rota, OpenAPI, lista branca, aviso no celular e texto da tela. Confirmar ainda não criava o gasto (nesta PR só recusava com erro; a PR 3 troca isso).
3. **Feita** `feat/muse-gasto-confirmar`: confirmação cria o gasto manual; alerta "Parece já lançado"; sem migration.
4. **Feita** `feat/muse-gasto-docs`: LGPD, `modulos.md`, `arquitetura.md`, `passagem.md`, `passagem-muse.md` e esta passagem.
5. Teste real no Muse e no celular (do Célio).

## Em aberto
- [ ] Texto da política de privacidade com a Meta como origem de gasto, descrição e nota (advogado).
- [ ] Teste real: o Muse propõe ("lança R$ 42,90 de pipoca no cinema de ontem, Lazer"), conferir a faixa na home e o aviso no celular, confirmar e ver o gasto na conta Dinheiro; repetir com um valor igual já lançado para ver o alerta.
- [ ] Escopo: a chave "Leitura e agenda" agora também propõe gasto.
- [ ] Os avisos no celular dos cinco grupos (e do Muse) seguem sem teste real.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; "pode empurrar?" antes do push; commits com `Co-Authored-By`.
