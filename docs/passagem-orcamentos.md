# Passagem — tela de Orçamentos (subcategorias, parte 2)

Estado em 2026-12-01. Leia antes `docs/modulos.md` (seções Saúde, Tags e "Subcategorias — parte 1") e `docs/arquitetura.md`.

## Já feito
- PR #116 (`feat/subcategorias`): subcategoria opcional nas regras, preenchida pelo banco quando informa, editor de compra, divisão na tela da categoria. Migration `20261201180000_subcategorias.sql` **escrita, não aplicada**.
- PR #115 (`feat/tags-e-fora-da-media`): tags e "fora da média". Migration `20261201170500_tags.sql` **não aplicada**. Conflito de doc já resolvido (rebase na main).
- Regras do projeto: homologação antes de produção; migration só com "pode aplicar" explícito; nenhum segredo em chat ou código; testes automatizados; empurrar só com "pode empurrar".

## Pedido a fazer (decisões já tomadas pelo Célio)
Página própria **Orçamentos** (ex.: `/contas/orcamentos`), aberta por uma linha no ⋮ da Saúde (a folha da Saúde fica só com a renda e aponta para ela).
1. **Linhas:** cada grupo que tem média nos meses anteriores vem **aberto** e **pré-preenchido** com a média arredondada (`mediaPorGrupo` + `sugerirTeto`, `lib/financas/saude.ts`); dentro dele, as subcategorias que também têm média. Quem não tem média fica recolhido.
2. **Confirmar:** botão "Confirmar todos" + ajuste linha a linha; salva tudo de uma vez; nada é gravado antes de tocar em salvar. Mostrar o valor já salvo quando houver.
3. A média **exclui** gastos "fora da média" (já é a regra de `mediaGastoMensal`/`mediaPorGrupo` na #115) e usa a subcategoria de `classificar(...).sub`.

## Falta construir
- `lib/financas/saude.ts`: `mediaPorSub(transacoes, mesAtual, regras)` análoga a `mediaPorGrupo`.
- Banco (nova migration, **só escrita**): tabela `orcamentos_subcategoria (casa_id, grupo, sub, teto, atualizado_em; pk casa_id+grupo+sub)` com RLS de leitura via `sou_membro_da_casa`, como `orcamentos_categoria`. Leitura tolerante à tabela ausente (códigos 42P01/PGRST205).
- Service + repo (`salvarOrcamento` já existe por grupo; criar o equivalente por subcategoria e um "salvar vários" validado) e ação em `app/contas/acoes.ts` com `revalidatePath('/contas','layout')`.
- Página `app/contas/orcamentos/page.tsx` + `ContasOrcamentos` (servidor) + `PainelOrcamentos`/`FormOrcamentos` (cliente), cabeçalho no padrão `CabecalhoModulo` com voltar para a Saúde.
- A Saúde passa a comparar o gasto com o teto da subcategoria também (opcional: só mostrar onde houver teto).
- Testes ao lado dos arquivos; atualizar `docs/modulos.md`.

## Cuidados
- Mergear #115 e #116 antes (a média depende de "fora da média" e de `sub`); partir de `origin/main` atualizada.
- Ler `node_modules/next/dist/docs/` antes de mexer em páginas (AGENTS.md).
- Pedir "pode aplicar" para aplicar as 3 migrations em homologação (`lev-homologacao`), conferindo as tabelas; produção só depois.
- Ainda abertos: rodar o diagnóstico do Pluggy em casa (`node --env-file=.env.local scripts/diagnostico-pluggy-investimentos.mjs`); stash `trabalho-nao-commitado-configuracoes-no-menu-acoes`; depois seguir para Projetos.
