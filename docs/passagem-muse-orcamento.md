# Levia – passagem: Muse e Levia se complementam entre compromissos e orçamento (desenho, 12/12/2026; atualizada em 12/12/2026)

Complementa `passagem-muse.md` (leitura), `passagem-muse-agenda.md` (criar e excluir compromissos) e `passagem-orcamentos.md`. **Status: PRs 1, 2 e 3 na main (#269, #270 e #271). PR 4 (conta a pagar proposta pelo Muse) pronta, com a migration `muse_pedidos_conta` aplicada na homologação. Faltam as PRs 5 e 6.**

## Ideia do Célio (12/12)
O Muse e o Levia trabalharem como assistentes que se complementam: o Muse ajuda a **analisar** e **organizar** o orçamento a partir dos compromissos, e o Levia mostra o custo e o impacto no próprio app.

## Decisões do Célio (12/12)
- **As quatro frentes valem:** (1) o Muse analisa se um compromisso cabe no orçamento; (2) o Muse sugere ajustes no orçamento; (3) o Levia mostra o custo no compromisso; (4) o Muse propõe uma conta a pagar para o compromisso.
- **Dados que podem sair do Levia para a Meta (além do que já sai):** orçamentos por categoria, gastos por categoria do mês e previsão dos próximos meses.
- **Custo do compromisso:** campo opcional de **custo previsto e categoria**.
- **Autonomia:** ajuste de orçamento o Muse **só sugere em texto** (quem muda é o Célio, no app). Conta a pagar o Muse **propõe com confirmação** (pedido pendente de 24 h, vale só se o Célio confirmar), no mesmo fluxo dos compromissos.

## Ajuste de desenho que decorre das decisões (importante)
O compromisso é visível para a família toda, inclusive filhos e tablet, e **filho não vê o dinheiro da casa**. Por isso o custo **não vai numa coluna de `quadro_compromissos`** (o RLS dessa tabela deixa filho ler a linha inteira). Vai numa **tabela à parte**, `quadro_compromisso_custos`, com leitura só para adultos com 2º fator. Na tela, só adultos veem o custo e o impacto.

## 1. Leitura nova (sem escrita; PRs 1 e 2, na main)
Todas `GET`, `no-store`, mesma chave só de leitura (não gera chave nova), mesmo molde `responderMuse`, só campos da lista branca (itens planos), presente oculto tirado **antes** de somar, projetos e investimentos fora. Código: regras em `lib/muse/orcamento.ts`, leitores em `services/muse-orcamento-leitores.ts`, rotas em `app/api/muse/{orcamentos,orcamentos/impacto,gastos-por-categoria,previsao}`.

| Rota | Entrega (item plano) |
|---|---|
| `/api/muse/orcamentos?mes=AAAA-MM` | uma linha por teto, da categoria (`sub` nula) e de cada subcategoria com teto: `grupo`, `sub`, `teto`, `gasto`, `percentualUsado` (pode passar de 100), `restante` (negativo = estourou). Mais usado primeiro. Só tetos maiores que zero |
| `/api/muse/gastos-por-categoria?mes=AAAA-MM` | linhas folha: `grupo`, `sub` (nula = gasto da categoria sem subcategoria), `total`. **Sem lançamento individual, sem descrição, sem nome de quem recebeu, sem tag nem nota** |
| `/api/muse/previsao?meses=N` (padrão 3, máx 12) | por mês futuro: `mes`, `entra` (renda cadastrada, nula se não houver), `sai` (gasto previsto), `sobra` (nula sem renda). Projetos ficam de fora |
| `/api/muse/orcamentos/impacto?categoria=&valor=&mes=` | **o Levia faz a conta, o Muse só explica:** `categoria`, `mes`, `valor`, `teto`, `gasto`, `restante`, `restanteAposValor`, `cabe`, `sobraDoMesAposValor`. Sem teto: campos nulos. Categoria que não existe: 404 `categoria-desconhecida` |

Decisões pequenas da implementação: gasto por categoria pela **data da compra**; `valor` do impacto positivo, com ponto, até 2 casas; mês atual ou passado usa o gasto real e a sobra da aba Mês; mês futuro usa o previsto e a sobra prevista.

## 2. Custo no compromisso (PR 3; migration aplicada na homologação em 12/12)
- Tabela `quadro_compromisso_custos` (chave `compromisso_id`, `casa_id`, `valor` numeric(12,2) >= 0, `categoria` 1 a 80 letras, `atualizado_em`). RLS de leitura: adulto com 2º fator (`sou_membro_da_casa`) que também enxerga o compromisso (`posso_ver_compromisso`). Sem escrita para `authenticated`/`anon`: só o servidor grava, depois de conferir o papel adulto. Apagar o compromisso leva o custo (cascade). Teste de RLS: `supabase/tests/rls_quadro_compromisso_custos.sql` (passou: adulto_aal2=1, aal1=0, anon=0, escrita negada, valor negativo e categoria vazia negados, um custo por compromisso, cascade ok).
- **Decisões (12/12):** o custo vale **por ocorrência** quando o compromisso se repete; **valor exige categoria** (e o contrário); só adulto com 2º fator vê e mexe (filho e tablet nem recebem os dados).
- **Onde fica na tela:** no cartão do compromisso da agenda (só adulto), bloco "Informar custo previsto" / "Editar custo" com valor e categoria (lista das categorias do Levia). Ficou no cartão, e não dentro do formulário do compromisso, para também valer para compromisso criado pelo Muse e para não mudar o fluxo de criar/editar que já funciona. Os dois campos vazios tiram o custo.
- **Impacto:** o Levia faz a conta com a mesma função do Muse (`calcularEntradasDoImpacto` em `services/muse-orcamento-leitores.ts`): para a ocorrência mostrada, valor × quantas vezes o compromisso acontece naquele mês, contra o teto da categoria. Texto: "Só com este compromisso, sobram/passa R$ X do orçamento de <categoria> em <mês>" (ou "não tem orçamento definido"; em compromisso que repete, mostra também "R$ 80 × 4 vezes em dezembro = R$ 320"). Falha na conta não derruba a agenda (mostra só o custo).
- **Limite conhecido:** o impacto considera **só aquele compromisso**; vários compromissos da mesma categoria no mesmo mês não se somam na linha. Se quiser somar, é ajuste futuro em `impactosDosCustos`.
- **Código:** regra pura `lib/quadro/custo.ts`; serviço `services/quadro-custos.ts` (ação `salvarCustoAcao` em `app/quadro/acoes.ts`); leitura e impacto `services/quadro-custos-repo.ts`; tela `components/CustoDoCompromisso.tsx`; LGPD: `lgpd-inventario.md` e exportação "Meus dados". O custo **não sai para o Muse** nesta etapa.

## 3. Conta a pagar proposta pelo Muse (PR 4; migration `20261213030000_muse_pedidos_conta` aplicada na homologação)
- **Decisões (12/12):** só **avulsa** (uma data de vencimento; mensal/anual o Célio cria no app); a **categoria tem de existir** no Levia (grupo e, se vier, sub); **vencimento passado é recusado** (hoje vale); no app o Célio **só confirma ou recusa** (sem editar valor ou data: para mudar, recusa e o Muse pede de novo).
- **Rota:** `POST /api/muse/agenda/pedidos-conta` (chave com escopo "agenda"). Corpo: `nome` (2 a 30 letras, como toda conta a pagar), `valor` (**número** em reais, até 2 casas, > 0), `vencimento` (AAAA-MM-DD), `grupo` e `sub` opcional. Qualquer outro campo (casaId, recorrencia, pago...) = 400. A casa, a pessoa e a chave vêm sempre da chave autenticada. Resposta: o pedido (lista branca `pedido`, agora com `valor`, `grupo` e `sub`), 201 ao criar, 200 se já existe um igual pendente. Erros 400 trazem um detalhe **fixo** (nunca o texto que o Muse mandou).
- **Categoria:** grupo e sub são trocados pelo nome oficial (sem diferenciar maiúsculas e acentos); grupo desconhecido ou sub que não existe naquele grupo = 400. Os grupos vêm do Levia mais os da casa; as subs, das sugeridas mais as criadas nas regras da casa (`subcategoriasDoGrupo`).
- **Banco:** `muse_pedidos` ganha `valor`, `grupo` e `sub` (nulos nos pedidos antigos); `acao` aceita `conta`; o check que amarra os campos à ação foi refeito (conta: nome em `titulo` de 2 a 30 letras, vencimento em `dia`, valor > 0 e grupo obrigatórios; sem hora, local nem compromisso). Teste: `supabase/tests/rls_muse_pedidos_conta.sql`.
- **Limites:** os mesmos dos compromissos e **compartilhados** (5 pendentes e 10 pedidos por hora por chave, somando criar, excluir e conta). Pedido igual a um pendente devolve o existente.
- **Confirmar:** mesmo fluxo da agenda (faixa na home e lista em Configurações > Muse; só o dono da chave, adulto com 2º fator; vale 24 h). O pedido é conferido de novo (dado estragado ou vencimento que passou = não cria, e o Célio recusa). A conta é criada por `criarContaAPagar` (o mesmo serviço do app), com a sessão dele, **sempre no espaço Família** e só se a casa da sessão for a do pedido. **Nasce solta**, avulsa, sem pagamento e sem ligação com compromisso. Se criar falha, o pedido volta a pendente.
- **Tela:** o card do pedido mostra o nome, "Vence Sex 18/12", "R$ 80,00 · Lazer › Cinema" e o aviso de que entra nas contas a pagar da família como avulsa e não paga nada. A home mostra "Muse propõe uma conta: <nome>".
- **Código:** regras puras `lib/muse/conta-pedidos.ts`; proposta `proporContaAPagar` em `services/muse-pedidos.ts` (+ `categoriasDaCasa` no repo); confirmação em `services/muse-decisoes.ts` (`confirmarPedidoDoMuse` agora recebe o repositório de contas); rota `app/api/muse/agenda/pedidos-conta`; OpenAPI e lista branca atualizados; LGPD (`muse_pedidos` e a Meta como origem de dado) atualizada.
- **Não testado com dado real:** só os testes automáticos (suíte inteira, eslint, `tsc` com o erro antigo do `LayoutProps`). A migration está aplicada na homologação e o teste de banco `supabase/tests/rls_muse_pedidos_conta.sql` **passou em 12/12** (conta válida e pedidos antigos ok; ação inválida, sem valor, sem grupo, valor zero, nome curto, hora, valor em compromisso e grupo em exclusão negados; authenticated=0, anon=0, escrita negada, apagar a chave leva o pedido).

## 4. Ajuste de orçamento: só texto
Sem rota de escrita. O Muse sugere com base nas leituras; o Célio muda em Saúde > Orçamentos.

## Privacidade e LGPD
Mais dado financeiro passa a sair para a Meta (orçamento, gasto por categoria e previsão, sempre agregados). Atualizar `lgpd-inventario.md`, seção 3.5 e o relatório de impacto (na PR 5), e o texto da política (Meta como destinatária) **com o advogado**. Nomes de categoria são texto livre da pessoa e saem como estão. O custo do compromisso (PR 3) já está no inventário e na exportação "Meus dados".

## Plano de PRs (empilhadas; Célio faz o merge)
1. **Feita (#269, na main)** `lib/muse/orcamento.ts` puro com testes.
2. **Feita (#270, na main)** rotas, leitores e OpenAPI das quatro leituras.
3. **Feita** migration `quadro_compromisso_custos` (aplicada na homologação) + serviço + tela do custo e do impacto.
4. **Feita** pedido `conta` do Muse (migration em `muse_pedidos` aplicada na homologação, rota, confirmação e tela).
5. Documentação (LGPD seção 3.5, `modulos.md`, `arquitetura.md`, `passagem-muse.md`).
6. Teste real no Muse (do Célio).

## Decisões confirmadas depois (12/12)
- A chave atual (só leitura) **passa a ler** orçamentos, gastos por categoria, previsão e impacto, sem gerar chave nova.
- O **Levia calcula o impacto** ("cabe?"); o Muse só explica.
- **Projetos ficam fora** da previsão que vai ao Muse.
- **Nomes de categoria saem como estão**.
- A conta a pagar proposta pelo Muse **nasce solta, com o nome do compromisso** (sem ligação; apagar o compromisso não mexe na conta).

## Em aberto
- [x] Custo por ocorrência quando o compromisso se repete: **sim, por ocorrência** (12/12).
- [ ] Texto da política de privacidade com a Meta recebendo orçamento, gasto por categoria e previsão (advogado).
- [ ] As rotas novas ainda não foram testadas com o Muse de verdade. Depois do deploy, testar "esse compromisso cabe no orçamento de Lazer?".
- [ ] Testar a tela do custo de verdade na homologação (agenda do Quadro, com um compromisso e uma categoria com teto).
- [ ] Testar o pedido de conta de verdade: o Muse propõe ("cria uma conta de R$ 80 para o cinema de sexta, categoria Lazer"), conferir a faixa na home, confirmar e ver a conta avulsa em Contas a pagar.
- [ ] Escopo: a chave "Leitura e agenda" agora também propõe conta. Chave que já existe com esse escopo passa a poder propor conta sem gerar outra.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; "pode empurrar?" antes do push; commits com `Co-Authored-By` e `Claude-Session`.
