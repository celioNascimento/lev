# Passagem: Projetos, entrega 2 (gastos reais marcados)

Branch `feat/projetos-gastos-reais` (partiu da `main` em bbfa685, depois do PR #117). Atualizado em 01/12/2026.

## Estado
- **Código pronto e verificado:** lint, `tsc`, 1199 testes e build passando. Não foi visto no celular nem em preview.
- **Migration `20261201200000_projeto_gastos.sql` escrita e NÃO aplicada.** Falta mostrar o SQL ao Célio, esperar "pode aplicar", aplicar em `lev-homologacao`, conferir `list_migrations`, renomear o arquivo para a versão registrada, rodar advisors e o teste `supabase/tests/rls_projeto_gastos.sql` (esperado: membro_aal2=1, aal1=0, estranho=0, anon -2, escrita negada, duas marcas na mesma compra negada, marca vazia negada, apagar projeto leva a marca).
- Sem a migration, as telas funcionam sem marcas (leitura tolerante), mas marcar dá erro de tabela inexistente (mensagem amigável).
- **Não empurrado.** Perguntar "pode empurrar?" antes do push; quem faz o merge é o Célio.

## O que foi feito
Ver `modulos.md`, seção 18. Resumo: marcar compra no extrato, no cartão e na tela do projeto; parcelada vale para todas as parcelas (chave); previsto x gasto por item na tela do projeto; compra marcada sai da média (`foraDaMedia`).

## Pendências
1. "pode aplicar" da migration e o teste de RLS acima.
2. Testar à mão (depois da migration): marcar uma compra à vista, marcar uma parcelada com "todas as parcelas", tirar a marca, "Adicionar compra" na tela do projeto, e ver o gasto no cabeçalho do projeto.
3. **Conferir com dados reais** se a descrição sem o "n/m" é estável de uma parcela para outra (a chave depende disso). Se uma parcela não pegar a marca, marcar só aquela ou ajustar `chaveParcela`.
4. Quando o PR #118 (docs do planejamento) for mesclado: em `projetos.md` trocar "Entrega 2: planejada" por "pronta", e em `passagem.md` apontar o próximo trabalho para a entrega 3 (previsão: linha "Projetos" na previsão dos meses futuros). Não editei esses dois aqui para não gerar conflito com o #118.
5. Branch remota `feat/projetos-gastos` (vazia): pode apagar.
6. Fora desta entrega: lista de compras por categoria na aba Mês (só se o Célio pedir); linha "Projetos" na previsão (entrega 3).

## Como retomar
Ler esta doc, `projetos.md` (seção "Entrega 2"), `modulos.md` (seção 18) e `arquitetura.md`. Padrão da marca: `transferencias_internas` (migration, service, repo, hook, componente).
