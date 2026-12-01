# Passagem — tela de Orçamentos (subcategorias, parte 2)

Estado em 2026-12-01 (tarde, depois do "pode aplicar e empurrar"). Leia antes `docs/modulos.md` (seções 14, 16, 17 e "Subcategorias — parte 1") e `docs/arquitetura.md`.

## Já feito
- PRs #115 (tags e "fora da média") e #116 (subcategorias parte 1) **mergeadas** na `main`.
- Migrations `tags` e `subcategorias` **aplicadas em `lev-homologacao`** (com o "pode aplicar" do Célio, 01/12). Registradas pelo Supabase como `20261201172648_tags` e `20261201172655_subcategorias`; os arquivos e as docs foram renomeados para essas versões. Conferido: `tags` e `tag_transacao` existem, vazias e com RLS ligada; a coluna `sub` existe em `regras_categoria` (4 regras, nenhuma com sub); advisors sem alerta novo.
- Branch `feat/orcamentos-subcategorias` (a partir da `main`), **empurrada, com PR aberto (ver abaixo)**:
  - `lib/financas/saude.ts`: `mediaPorSub`, `gastosPorSub`; `avaliarSaude` aceita `orcamentosSub` e `gastosPorSub` (linhas com `sub`).
  - `lib/financas/orcamentos.ts`: `montarOrcamentos` (linhas abertas/pré-preenchidas com a média; recolhidas sem média) e `chaveOrcamento`.
  - `services/orcamentos.ts` + `orcamentos-repo.ts`: salvar vários tetos validados (tudo ou nada na validação), remover teto de subcategoria, leitura tolerante à tabela ausente.
  - Ações `salvarOrcamentosAcao` e `removerOrcamentoSubAcao`; hook `useFormOrcamentos`; página `/contas/orcamentos` com `ContasOrcamentos`, `PainelOrcamentos` e `FormOrcamentos` ("Confirmar todos" + ajuste linha a linha; nada grava antes).
  - Saúde: folha do ⋮ só com a renda e um link para Orçamentos; linha "Orçamentos por categoria" no ⋮; card de orçamento mostra subcategorias que têm teto.
  - Migration `orcamentos_subcategoria` **aplicada em homologação** (registrada como `20261201175256`, arquivo renomeado); teste de RLS rodado e ok (membro aal2=1, aal1=0, estranho=0, anon negado, escrita negada); advisors sem alerta novo.
  - Conferido: lint, tipos, 1157 testes (154 arquivos) e build ok.

## Falta
1. O Célio mergear o PR de `feat/orcamentos-subcategorias` (ordem: só ele faz o merge).
2. Olhar a tela de verdade (celular ou preview da Vercel): linhas abertas/recolhidas, campos pré-preenchidos, botão "Confirmar todos" no rodapé. Só foi verificada por testes, não por foto. Testar gravar um teto de subcategoria de verdade.
3. Opcional: `salvarOrcamentoAcao` (um teto só) ficou sem uso na interface; pode sair numa limpeza.

## Ainda abertos (de antes)
- Rodar o diagnóstico do Pluggy em casa: `node --env-file=.env.local scripts/diagnostico-pluggy-investimentos.mjs`.
- Stash `trabalho-nao-commitado-configuracoes-no-menu-acoes`.
- Depois, seguir para Projetos.

## Cuidados
- Homologação antes de produção (hoje só existe homologação). Migration só com "pode aplicar" explícito. Nenhum segredo em chat ou código.
- Ler `node_modules/next/dist/docs/` antes de mexer em páginas (AGENTS.md). Para o typecheck local, rodar `npx next typegen` uma vez (gera `LayoutProps`).
