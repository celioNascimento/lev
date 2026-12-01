# Passagem — tela de Orçamentos (subcategorias, parte 2)

Estado em 2026-12-01 (tarde). Leia antes `docs/modulos.md` (seções 14, 16, 17 e "Subcategorias — parte 1") e `docs/arquitetura.md`.

## Já feito
- PRs #115 (tags e "fora da média") e #116 (subcategorias parte 1) **mergeadas** na `main`.
- Migrations `tags` e `subcategorias` **aplicadas em `lev-homologacao`** (com o "pode aplicar" do Célio, 01/12). Registradas pelo Supabase como `20261201172648_tags` e `20261201172655_subcategorias`; os arquivos e as docs foram renomeados para essas versões. Conferido: `tags` e `tag_transacao` existem, vazias e com RLS ligada; a coluna `sub` existe em `regras_categoria` (4 regras, nenhuma com sub); advisors sem alerta novo.
- Branch `feat/orcamentos-subcategorias` (a partir da `main`), **commitada, ainda não empurrada**:
  - `lib/financas/saude.ts`: `mediaPorSub`, `gastosPorSub`; `avaliarSaude` aceita `orcamentosSub` e `gastosPorSub` (linhas com `sub`).
  - `lib/financas/orcamentos.ts`: `montarOrcamentos` (linhas abertas/pré-preenchidas com a média; recolhidas sem média) e `chaveOrcamento`.
  - `services/orcamentos.ts` + `orcamentos-repo.ts`: salvar vários tetos validados (tudo ou nada na validação), remover teto de subcategoria, leitura tolerante à tabela ausente.
  - Ações `salvarOrcamentosAcao` e `removerOrcamentoSubAcao`; hook `useFormOrcamentos`; página `/contas/orcamentos` com `ContasOrcamentos`, `PainelOrcamentos` e `FormOrcamentos` ("Confirmar todos" + ajuste linha a linha; nada grava antes).
  - Saúde: folha do ⋮ só com a renda e um link para Orçamentos; linha "Orçamentos por categoria" no ⋮; card de orçamento mostra subcategorias que têm teto.
  - Migration **escrita, não aplicada**: `20261201190000_orcamentos_subcategoria.sql` (+ teste `supabase/tests/rls_orcamentos_subcategoria.sql`).
  - Conferido: lint, tipos, 1157 testes (154 arquivos) e build ok.

## Falta
1. **"Pode aplicar"** para `20261201190000_orcamentos_subcategoria.sql` em homologação (o do início da tarde cobriu só tags e subcategorias, porque esta ainda não existia). Depois: conferir a tabela, `get_advisors`, rodar `rls_orcamentos_subcategoria.sql` e renomear o arquivo para a versão registrada (`list_migrations`). Até lá a tela funciona para categorias; gravar teto de subcategoria dá erro amigável.
2. **"Pode empurrar?"** para a branch `feat/orcamentos-subcategorias` e abrir o PR pela API REST (ver "Fluxo de PR" em `arquitetura.md`). Quem faz o merge é o Célio.
3. Olhar a tela de verdade (celular ou preview da Vercel): linhas abertas/recolhidas, campos pré-preenchidos, botão "Confirmar todos" fixo no rodapé. Só foi verificada por testes, não por foto.
4. Opcional: `salvarOrcamentoAcao` (um teto só) ficou sem uso na interface; pode sair numa limpeza.

## Ainda abertos (de antes)
- Rodar o diagnóstico do Pluggy em casa: `node --env-file=.env.local scripts/diagnostico-pluggy-investimentos.mjs`.
- Stash `trabalho-nao-commitado-configuracoes-no-menu-acoes`.
- Depois, seguir para Projetos.

## Cuidados
- Homologação antes de produção (hoje só existe homologação). Migration só com "pode aplicar" explícito. Nenhum segredo em chat ou código.
- Ler `node_modules/next/dist/docs/` antes de mexer em páginas (AGENTS.md). Para o typecheck local, rodar `npx next typegen` uma vez (gera `LayoutProps`).
