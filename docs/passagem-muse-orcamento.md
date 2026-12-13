# Levia – passagem: Muse e Levia se complementam entre compromissos e orçamento (desenho, 12/12/2026; atualizada em 12/12/2026)

Complementa `passagem-muse.md` (leitura), `passagem-muse-agenda.md` (criar e excluir compromissos) e `passagem-orcamentos.md`. **Status: PRs 1 e 2 na main (#269 e #270: regras puras e as quatro rotas de leitura). PR 3 (custo no compromisso) pronta, com a migration `quadro_compromisso_custos` já aplicada na homologação. Faltam as PRs 4 a 6.**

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

## 3. Conta a pagar proposta pelo Muse (PR 4; depende da agenda do Muse, `passagem-muse-agenda.md`)
- Novo tipo de pedido em `muse_pedidos`: `conta` (nome, valor, vencimento, categoria). **Altera a tabela `muse_pedidos` (check de `acao` e colunas novas); migration só criada, só com "pode aplicar".**
- Mesmo fluxo: Muse propõe → pendente 24 h → faixa na home e lista em Configurações > Muse → o Célio confirma → o app cria a conta a pagar pelo serviço que já existe, com a sessão dele. Só o dono da chave confirma. Mesmos limites (5 pendentes, 10 por hora). Exige chave com escopo "agenda".

## 4. Ajuste de orçamento: só texto
Sem rota de escrita. O Muse sugere com base nas leituras; o Célio muda em Saúde > Orçamentos.

## Privacidade e LGPD
Mais dado financeiro passa a sair para a Meta (orçamento, gasto por categoria e previsão, sempre agregados). Atualizar `lgpd-inventario.md`, seção 3.5 e o relatório de impacto (na PR 5), e o texto da política (Meta como destinatária) **com o advogado**. Nomes de categoria são texto livre da pessoa e saem como estão. O custo do compromisso (PR 3) já está no inventário e na exportação "Meus dados".

## Plano de PRs (empilhadas; Célio faz o merge)
1. **Feita (#269, na main)** `lib/muse/orcamento.ts` puro com testes.
2. **Feita (#270, na main)** rotas, leitores e OpenAPI das quatro leituras.
3. **Feita** migration `quadro_compromisso_custos` (aplicada na homologação) + serviço + tela do custo e do impacto.
4. Pedido `conta` do Muse (migration em `muse_pedidos`, rota, tela de confirmação).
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

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; "pode empurrar?" antes do push; commits com `Co-Authored-By` e `Claude-Session`.
