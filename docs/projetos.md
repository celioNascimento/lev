# Módulo 2 do Lev: Projetos e planejamentos

Plano de 2026-11-29. Segue as regras de [`arquitetura.md`](arquitetura.md): service fala com o banco, lib é regra pura, hook é estado, componente é desenho. O mapa do que já existe está em [`modulos.md`](modulos.md) (seção 10 para este módulo).

## Estado
- **Entrega 1 (projeto e orçamento previsto): pronta**, branch `feat/projetos-orcamento`. Lint, testes e build passando. Migration `20261130014336_projetos.sql` **aplicada em homologação em 29/11** (com "pode aplicar"); teste de RLS ok (membro_aal2=3, aal1=0, estranho=0, anon erro, escrita negada, regras negadas, apagar projeto leva itens); advisors sem novidades (só os 2 avisos antigos); dados intactos (217 transações, 32 investimentos, 2 contas).
- **Links de referência por item e zona de perigo:** prontos e na branch do PR #59. Migration `20261130020115_projeto_item_links.sql` **aplicada em homologação em 30/11** (com "pode aplicar"); teste de RLS ok (membro_aal2=1, aal1=0, estranho=0, anon erro, escrita negada, javascript:, sem esquema, preço zero e título vazio negados, apagar item leva links); dados intactos (217 transações, 32 investimentos, 2 contas).
- **PR da entrega 1: #59** (`feat/projetos-orcamento`) e **#60** (docs) já mesclados em 29/11. O #59 foi mesclado antes dos últimos commits (zona de perigo, links, docs); eles seguem na branch `feat/projetos-links-e-perigo` (PR a abrir, aguarda "pode empurrar").
- **Plano por mês + observação maior (30/11):** branch `feat/projetos-plano-mensal`. A seção "Previsto por mês" virou "Plano por mês": um cartão por mês (total, itens do mês e uma nota livre de até 1000 letras; "Adicionar mês" abre mês só com nota). A observação do projeto sobe de 500 para 2000 letras. Migration `20261130023455_projeto_plano_mensal.sql` (tabela `projeto_notas_mes` + novo limite) **aplicada em homologação em 30/11** (com "pode aplicar"); teste de RLS ok (membro_aal2=1, aal1=0, estranho=0, anon erro, escrita negada, mês inválido, nota vazia, nota de 1001 e mês repetido negados, observação 2000 ok e 2001 negada, apagar projeto leva notas); advisors só com os 2 avisos antigos; dados intactos (217 transações, 32 investimentos, 2 contas, 1 projeto).
- **Tela de projetos (30/11):** "Novo projeto" virou o botão "+ Novo projeto" no topo (formulário abre ao tocar; já vem aberto quando não há projetos); ao criar, abre direto a tela do projeto novo; concluídos e cancelados ficam numa seção recolhida. Sem migration. Branch `feat/projetos-novo-projeto`.
- **Opções escolhidas nos links + item recolhível (30/11):** branch `feat/projeto-opcoes-escolhidas`. Cada item do orçamento começa recolhido; cada link com preço ganha uma caixinha e a soma das opções marcadas aparece à parte do previsto (no item e no topo do projeto). Migration `20261130123326_projeto_links_escolhidos.sql` (coluna `escolhido` + `check` de que só vale com preço) **aplicada em homologação em 30/11** (com "pode aplicar"); teste de RLS ok (padrão falso, escolher com preço ok, escolher sem preço negado, membro aal2 lê, aal1=0, estranho=0, escrita pelo navegador negada); advisors só com os 2 avisos antigos; dados intactos (217 transações, 32 investimentos, 2 contas, 1 projeto, 1 item, 1 link). Teste em `supabase/tests/rls_projeto_links_escolhidos.sql`.
- **Entrega 2 (gastos reais): planejada, nenhum código escrito.** Branch `feat/projetos-gastos` criada a partir da entrega 1 (só local). Ver "Entrega 2: decisões e desenho" abaixo.
- Entregas 3 a 5: não começadas.

## O que é
Uma ferramenta na home (`lib/ferramentas.ts`, id `planejamento`, rota `/projetos`) para planejar coisas que custam dinheiro e levam tempo, ligada às Contas: o gasto real vem das compras do banco e do cartão; o gasto planejado entra na previsão dos meses futuros.

Tipos: **obra ou reforma**, **compra grande**, **viagem** e **meta de poupança**. Um modelo só, com o campo `tipo`. A meta de poupança tem um pedaço próprio (alvo, data e fontes de saldo) e só aparece ao criar projeto quando a tela dela existir (`TIPOS_PARA_CRIAR`).

## Decisões (29/11, do Célio)
- **Cada projeto acompanha:** orçamento previsto x gasto, etapas e prazos, comparação de orçamentos, anexos e notas.
- **Gasto real vem das Contas:** o Célio marca uma compra do banco/cartão como "do projeto" (mesmo jeito do "É renda" e do "Não foi gasto?"); o Lev soma. Dinheiro vivo entra pelo lançamento manual das Contas e é marcado do mesmo jeito. Não há tela de gasto digitado dentro do projeto.
- **Previsto por mês:** em cada item do orçamento, o Célio diz quanto e em que mês vai sair (ex.: R$ 2.000 em março).
- **Entra na previsão** dos meses futuros da aba Mês.
- **Compra marcada sai da média por categoria** usada na previsão (para não contar duas vezes). Vale para todos os projetos, sem chave por projeto.
- **Cotações:** por item (várias cotações, uma vencedora que vira o previsto) **e** por fornecedor inteiro (total de cada fornecedor lado a lado).
- **Etapas:** lista simples (nome, data prevista, status a fazer / fazendo / feita, observação).
- **Anexos:** só links e notas. Fotos e pastas ficam no Google Drive; o Lev guarda o endereço colado. Sem login Google, sem upload, sem segredo novo.
- **Links de referência por item (30/11, pedido do Célio, adiantado da entrega 5):** em cada item, linhas de link com **título + endereço + preço opcional** (ex.: dois modelos de piso que agradaram). Começa com uma linha pronta e o botão "+ Adicionar link" abre outra. O preço é só referência, não entra no previsto. **Escolha de opções (30/11, decisões do Célio):** marcar quantas opções quiser por item (caixinhas); o preço do link é o valor final da opção (sem quantidade); a soma das escolhidas é um **total separado**, ao lado do previsto, sem mexer nele; o card do item começa recolhido. Um "usar como previsto" fica para a entrega de cotações. Links do projeto inteiro (ex.: pasta do Drive) ainda não existem; usariam a mesma estrutura numa tabela própria.
- **Apagar projeto (30/11):** fica só na **zona de perigo**, no fim da tela do projeto (vermelho, aviso do que some, confirmação).
- **Meta de poupança:** o progresso vem do saldo real das contas e investimentos escolhidos como fonte.
- **Quem usa:** Célio e Giselle, projetos da casa (todos veem e editam). A Giselle ainda não tem login; o desenho já usa `casa_id`, então não precisa mudar quando ela entrar.
- **Sem projeto real em mente:** a estrutura é testada com exemplos criados à mão em homologação.

## Modelo de dados
Todas com RLS só de `select` para membro com `aal2`; gravação só por ação do servidor depois de `obterCasaId()` (receita "Adicionar uma gravação").

| Tabela | O que guarda | Entrega |
|---|---|---|
| `projetos` | casa, nome, tipo, situação (planejando, andando, concluído, cancelado), observação | 1 (feita) |
| `projeto_itens` | itens do orçamento (ex.: Pintura) | 1 (feita) |
| `projeto_previsto` | valor previsto de um item em um mês (AAAA-MM); única por item + mês | 1 (feita) |
| `projeto_gastos` | marca de uma transação como do projeto (e, opcional, de um item); **única por transação** | 2 |
| `projeto_fornecedores`, `projeto_cotacoes` | quem orça e o valor por item (sem item = orçamento fechado do fornecedor); cotação vencedora do item | 5 |
| `projeto_etapas` | nome, data prevista, situação, observação | 4 |
| `projeto_item_links` | links de referência de um item: título, endereço, preço opcional | 1 (feita; migration `20261130020115` aplicada) |
| `projeto_links` | links do projeto inteiro (ex.: pasta do Drive) e notas | 5 |
| `projeto_fontes` e colunas de meta em `projetos` | (meta) valor-alvo, data-alvo e contas/investimentos cujo saldo conta | 5 |

Apagar projeto apaga só o que é dele; nunca toca em `transacoes_bancarias`.

## Regras de conta
- **Mês do gasto marcado = mês do caixa** (o da fatura, no cartão), o mesmo critério da aba Mês. O previsto do projeto também é por mês de caixa.
- **Previsto x gasto:** por item e total, com o que falta. Gasto sem item entra no total do projeto, em "Sem item".
- **Na previsão (`montarPrevisao`):** nova linha "Projetos" = previsto do mês menos o que já foi comprado e marcado naquela fatura (nunca negativa), igual à lógica do "o que falta" da média. `mesesDaMedia` passa a ignorar compras marcadas. Sobra prevista = renda − gasto previsto (agora com projetos).
- **Cotações:** vencedora do item vira o previsto sugerido (o Célio confirma). Total por fornecedor soma as cotações dele; se ele não cobriu todos os itens, o Lev avisa "faltam itens".
- **Meta:** progresso = soma do saldo das fontes; mostra % e "faltam R$ X"; aporte mensal sugerido = (alvo − atual) ÷ meses até a data (só informativo). Meta **não** entra na previsão de gasto.
- **Links:** só `https://` e `http://`; rejeitar qualquer outro esquema.
- **Itens:** nome único por projeto (sem diferenciar acento ou maiúscula), até 50 por projeto.

## Entregas (um PR cada, empilhados; homologação antes de tudo; migration só com "pode aplicar")
1. **Projeto e orçamento:** migration, lista e criação de projetos, itens com previsto por mês, card na home. *(pronta no código)*
2. **Gastos reais:** migration `projeto_gastos`, botão para marcar a compra, previsto x gasto, compra marcada fora da média.
3. **Previsão:** linha "Projetos" nos meses futuros e ajuste da média.
4. **Etapas e prazos.**
5. **Cotações** (por item e por fornecedor), depois **links e notas**, depois **meta de poupança** (cada uma pode virar PR próprio).

## Entrega 2: decisões e desenho (29/11 noite)
Respostas do Célio:
- **Onde marcar** ("É de um projeto"): no extrato da conta, na tela do cartão e na tela do projeto ("Adicionar compra", que lista as compras recentes para escolher). Aba Mês: fora (ver abaixo).
- **Parcelada:** marca **todas** as parcelas, as já lidas e as que chegarem depois.
- **Item:** opcional (escolhe o item do orçamento ou deixa em "Sem item").
- **Compra marcada sai da média por categoria** da previsão (decisão anterior; entra nesta entrega junto da marca).

Achado ao ler o código, **decidido pelo Célio em 29/11 (opção b)**: a aba Mês só mostra categorias ("Onde o dinheiro foi"); compras individuais só aparecem em "Para revisar". **A aba Mês fica de fora** da marcação: a mesma compra se marca no extrato da conta, na tela do cartão e na tela do projeto ("Adicionar compra"). Uma lista de compras por categoria na aba Mês só se o Célio pedir no futuro.

Desenho proposto (segue o padrão de `transferencias_internas`):
- Tabela `projeto_gastos` (casa, projeto, item opcional, **`transacao_id` OU `chave_parcela`**). Índices únicos **parciais** (um por transação; um por chave): gravar conferindo antes, **sem `upsert`** (lição 13 de `arquitetura.md`).
- `chave_parcela` = descrição sem o sufixo "n/m" (normalizada) + total de parcelas + conta. Marcar uma parcela grava a chave; a leitura (`listarTransacoes`) dá a mesma marca a toda compra com a chave, inclusive as que chegarem depois. Valor da parcela não entra na chave (pode variar em centavos). Compra sem parcela usa só `transacao_id`.
- Leitura: `TransacaoBruta.projeto?: { projetoId, itemId | null }`, preenchido em `listarTransacoes` (junta `projeto_gastos`, como faz com notas e ajustes).
- Componente único `MarcarProjeto` (janela: escolher projeto e item opcional; desfazer), hook `useMarcarProjeto`, ações `marcarCompraProjetoAcao` / `desmarcarCompraProjetoAcao`, service `services/projetos-gastos.ts` + repo.
- Só compras de verdade (gasto ou estorno), do banco ou lançadas à mão; não vale para pagamento de fatura, transferência entre contas suas nem investimento.
- Tela do projeto: previsto x gasto por item e total (o que falta), mais "Sem item". Gasto no **mês do caixa**.
- Média da previsão (`mesesDaMedia`/`montarPrevisao`): ignorar compras marcadas. A linha "Projetos" na previsão é a entrega 3.
- Testes: lib pura da chave e do gasto por projeto, service com repo falso, componentes, RLS (`supabase/tests/rls_projetos_gastos.sql`), e os de extrato/cartão que já existem.

## A decidir durante a construção
- **Compra parcelada:** decidido (marca todas, via `chave_parcela`); falta só conferir com dados reais se a descrição sem o "n/m" é estável de uma parcela para outra.
- **Meta com fonte compartilhada:** o saldo inteiro da fonte conta; se duas metas usarem a mesma conta, o Lev avisa.
- **Lembretes** de etapa atrasada: fora do primeiro corte.
