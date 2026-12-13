# Levia – passagem: Muse e Levia se complementam entre compromissos e orçamento (desenho, 12/12/2026; atualizada em 12/12/2026)

Complementa `passagem-muse.md` (leitura), `passagem-muse-agenda.md` (criar e excluir compromissos) e `passagem-orcamentos.md`. **Status: PRs 1 e 2 abertas (#269 e #270, empilhadas): regras puras e as quatro rotas de leitura. Sem migration até aqui. Faltam as PRs 3 a 6.**

## Ideia do Célio (12/12)
O Muse e o Levia trabalharem como assistentes que se complementam: o Muse ajuda a **analisar** e **organizar** o orçamento a partir dos compromissos, e o Levia mostra o custo e o impacto no próprio app.

## Decisões do Célio (12/12)
- **As quatro frentes valem:** (1) o Muse analisa se um compromisso cabe no orçamento; (2) o Muse sugere ajustes no orçamento; (3) o Levia mostra o custo no compromisso; (4) o Muse propõe uma conta a pagar para o compromisso.
- **Dados que podem sair do Levia para a Meta (além do que já sai):** orçamentos por categoria, gastos por categoria do mês e previsão dos próximos meses. (Ele marcou também "nada além do que já sai"; confirmou depois que valem os três.)
- **Custo do compromisso:** campo opcional de **custo previsto e categoria**.
- **Autonomia:** ajuste de orçamento o Muse **só sugere em texto** (quem muda é o Célio, no app). Conta a pagar o Muse **propõe com confirmação** (pedido pendente de 24 h, vale só se o Célio confirmar), no mesmo fluxo dos compromissos.

## Ajuste de desenho que decorre das decisões (importante)
O compromisso é visível para a família toda, inclusive filhos e tablet, e **filho não vê o dinheiro da casa**. Por isso o custo **não vai numa coluna de `quadro_compromissos`** (o RLS dessa tabela deixa filho ler a linha inteira). Vai numa **tabela à parte**, `quadro_compromisso_custos`, com RLS só para adultos com 2º fator (`sou_membro_da_casa`). Na tela, só adultos veem o custo e o impacto.

## 1. Leitura nova (sem escrita; PRs 1 e 2, feitas)
Todas `GET`, `no-store`, mesma chave só de leitura (não gera chave nova), mesmo molde `responderMuse`, só campos da lista branca (itens planos), presente oculto tirado **antes** de somar, projetos e investimentos fora. Código: regras em `lib/muse/orcamento.ts`, leitores em `services/muse-orcamento-leitores.ts`, rotas em `app/api/muse/{orcamentos,orcamentos/impacto,gastos-por-categoria,previsao}`.

| Rota | Entrega (item plano) |
|---|---|
| `/api/muse/orcamentos?mes=AAAA-MM` | uma linha por teto, da categoria (`sub` nula) e de cada subcategoria com teto: `grupo`, `sub`, `teto`, `gasto`, `percentualUsado` (pode passar de 100), `restante` (negativo = estourou). Mais usado primeiro. Só tetos maiores que zero |
| `/api/muse/gastos-por-categoria?mes=AAAA-MM` | linhas folha: `grupo`, `sub` (nula = gasto da categoria sem subcategoria), `total`. A soma das linhas de uma categoria é o gasto dela, sem contar em dobro. **Sem lançamento individual, sem descrição, sem nome de quem recebeu, sem tag nem nota** |
| `/api/muse/previsao?meses=N` (padrão 3, máx 12) | por mês futuro (a partir do próximo): `mes`, `entra` (renda cadastrada, nula se não houver), `sai` (gasto previsto), `sobra` (nula sem renda). Projetos ficam de fora (lista de projetos vai vazia à previsão) |
| `/api/muse/orcamentos/impacto?categoria=&valor=&mes=` | **o Levia faz a conta, o Muse só explica:** `categoria`, `mes`, `valor` (eco), `teto`, `gasto`, `restante`, `restanteAposValor`, `cabe`, `sobraDoMesAposValor`. Sem teto na categoria: `teto`, `restante`, `restanteAposValor` e `cabe` nulos. Categoria que não existe: 404 `categoria-desconhecida` |

Decisões pequenas tomadas na implementação (rever se quiser diferente):
- Gasto por categoria pela **data da compra** (mesmo critério das telas Saúde e Orçamentos), não pelo mês da fatura.
- `valor` do impacto: positivo, com ponto, até 2 casas (`150.50`); `categoria` de 1 a 80 caracteres, achada sem diferenciar maiúsculas e acentos; `mes` do atual até 12 meses à frente (ou passado).
- **Mês atual ou passado:** `gasto` = o que já saiu na categoria; `sobraDoMesAposValor` = sobra da aba Mês menos o valor. **Mês futuro:** `gasto` = o previsto da categoria na previsão; `sobraDoMesAposValor` = sobra prevista menos o valor (nula sem renda).
- A leitura base pega os 3 meses antes do mês pedido, como as telas (cartão e "gasto de outro mês" entram certo).

## 2. Custo no compromisso (PR 3; migration só criada, NÃO aplicada)
- Tabela `quadro_compromisso_custos`: `compromisso_id` (chave, cascade), `casa_id`, `valor` (>= 0), `categoria` (nome do grupo de orçamento), `atualizado_em`. RLS só adulto com 2º fator; filho e tablet não leem.
- Tela do compromisso (só adulto): campos opcionais "Custo previsto" e "Categoria"; linha de impacto ("Sobram R$ X do orçamento de <categoria> neste mês"). Serviço em `services/` e regra pura em `lib/`.
- Compromisso que se repete: o custo vale por ocorrência (a decidir; ver em aberto).

## 3. Conta a pagar proposta pelo Muse (PR 4; depende da agenda do Muse, `passagem-muse-agenda.md`)
- Novo tipo de pedido em `muse_pedidos`: `conta` (nome, valor, vencimento, categoria). **Altera a tabela `muse_pedidos` (check de `acao` e colunas novas); migration só criada, só com "pode aplicar".**
- Mesmo fluxo: Muse propõe → pendente 24 h → faixa na home e lista em Configurações > Muse → o Célio confirma → o app cria a conta a pagar pelo serviço que já existe, com a sessão dele. Só o dono da chave confirma. Mesmos limites (5 pendentes, 10 por hora). Exige chave com escopo "agenda".

## 4. Ajuste de orçamento: só texto
Sem rota de escrita. O Muse sugere com base nas leituras; o Célio muda em Saúde > Orçamentos.

## Privacidade e LGPD
Mais dado financeiro passa a sair para a Meta (orçamento, gasto por categoria e previsão, sempre agregados). Atualizar `lgpd-inventario.md`, seção 3.5 e o relatório de impacto (na PR 5), e o texto da política (Meta como destinatária) **com o advogado**. Nomes de categoria são texto livre da pessoa e saem como estão.

## Plano de PRs (empilhadas; Célio faz o merge)
1. **Feita (#269)** `lib/muse/orcamento.ts` puro com testes: gastos por categoria, orçamentos, previsão e impacto (lista branca + exclusões).
2. **Feita (#270, empilhada sobre a #269)** rotas, leitores e OpenAPI das quatro leituras. Sem migration. Teste novo trava toda rota do Muse no molde `responderMuse`.
3. Migration `quadro_compromisso_custos` (criada, não aplicada) + serviço + tela do custo e do impacto.
4. Pedido `conta` do Muse (migration em `muse_pedidos`, rota, tela de confirmação).
5. Documentação (LGPD, `modulos.md`, `arquitetura.md`, `passagem-muse.md`).
6. Teste real no Muse (do Célio).

## Decisões confirmadas depois (12/12)
- A chave atual (só leitura) **passa a ler** orçamentos, gastos por categoria, previsão e impacto, sem gerar chave nova.
- O **Levia calcula o impacto** ("cabe?"); o Muse só explica.
- **Projetos ficam fora** da previsão que vai ao Muse.
- **Nomes de categoria saem como estão** (texto livre do Célio). Se um dia houver categoria sensível, decidir na hora.
- A conta a pagar proposta pelo Muse **nasce solta, com o nome do compromisso** (sem ligação; apagar o compromisso não mexe na conta).

## Em aberto
- [ ] Custo por ocorrência quando o compromisso se repete? (o Muse só cria compromissos sem repetição, mas o app permite repetir). **Precisa de resposta antes da PR 3.**
- [ ] Texto da política de privacidade com a Meta recebendo orçamento, gasto por categoria e previsão (advogado).
- [ ] As rotas novas ainda não foram testadas com o Muse de verdade (só testes automáticos). Depois do merge e do deploy, testar "esse compromisso cabe no orçamento de Lazer?".

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; "pode empurrar?" antes do push; commits com `Co-Authored-By` e `Claude-Session`.
