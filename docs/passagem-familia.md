# Passagem: contas individuais e família (01/12)

## Decisão (Célio)
- Cada pessoa tem login próprio (a Giselle deixa de usar o e-mail do Célio). Cadastro público segue fechado.
- Dois espaços: **pessoal** (só da pessoa) e **família** (compartilhado). Na família os dois veem e editam tudo (contas, cartões, gastos, projetos e planos).
- Seletor **Tudo / Meu / Família** na home e na previsão (Tudo soma sem contar duas vezes).
- Dados de hoje viram a família, sem mexer neles. Pluggy de cada um fica no espaço onde for conectado.
- Convite: o Célio cria o usuário no painel do Supabase com senha provisória; a pessoa troca a senha no Lev.

## Passo 1 (feito, PR #125, já na main)
- Tela `/seguranca/senha` (☰ → Trocar senha): `lib/auth/senha.ts`, `services/autenticacao.ts` (`trocarSenha`), `hooks/useTrocarSenha.ts`, `components/TelaTrocarSenha.tsx`.
- QR do aparelho corrigido (prefixo duplicado) e links no ☰: Cadastrar outro aparelho, Trocar senha.
- **Entrada da Giselle (manual, sem código):** (1) painel do Supabase `lev-homologacao`, Authentication → Users → Add user, com o e-mail dela, senha provisória e "Auto Confirm User"; (2) SQL: `insert into public.casa_membros (casa_id, user_id) select c.id, u.id from public.casas c, auth.users u where c.tipo = 'familia' and u.email = '<email dela>'` (só com um "pode aplicar" explícito do Célio; o filtro `tipo = 'familia'` só vale depois da migration 1A, antes dela tire essa condição); (3) ela entra, cadastra o aparelho (QR) e troca a senha.
- Nada muda nas telas: com uma casa só, `obterCasaId()` continua achando a casa.

## Passo 2: espaços família e pessoal
Problema: `obterCasaId()` (services/personalizacao-repo.ts) devolve a casa só quando a pessoa tem **exatamente uma**; com duas (pessoal + família) devolve null e as ~94 gravações falham. Leituras por RLS já devolvem a união das casas da pessoa.

### Decisões do Célio (01/12)
- A conexão Pluggy que já existe fica na **família**.
- Ao sair da família, **tudo fica na família**: a pessoa só perde o acesso (remoção manual por ele no painel). Não há cópia nem mudança de dono.
- Com o seletor em **Tudo**, ao criar algo (gasto manual, conectar banco, projeto) o app **pergunta o espaço** (Meu ou Família). Em "Meu" ou "Família", grava ali.
- A casa pessoal de cada um é criada por **migration** para os membros atuais, e por gatilho para quem entrar na família depois.

### Ordem (para as gravações não pararem no meio)
Com duas casas por pessoa, a casa deixa de ser única. Por isso a casa pessoal só nasce depois que o app souber escolher a casa ativa **e** filtrar as leituras.
1. **1A, feita (PR #128)**: migration `20261201210000_casas_tipo_familia_pessoal.sql`: `casas.tipo` ('familia' | 'pessoal', padrão 'familia'), `casas.dono_id` (obrigatório na pessoal, proibido na família), uma pessoal por dono e gatilho que só deixa o dono ser membro da pessoal. **Aplicada na homologação em 01/12; `supabase/tests/rls_casas_tipo.sql` passou em tudo** e a casa de hoje ficou como 'familia', sem mexer em dados. Produção: ainda não (só com "pode aplicar").
2. **Casa ativa + seletor, feita (PR #129, na main)**:
   - `lib/espaco/` (regras puras, cookie `lev_espaco`, conferência no navegador); padrão família; com uma casa só tudo segue como hoje.
   - `obterCasaId()` devolve a casa do espaço; em "Tudo" devolve null (o servidor nunca grava em "Tudo"). `banco-repo`: conexão nova sem ninguém na frente vai para a família.
   - Seletor Tudo/Meu/Família (`FaixaEspaco`) na home e em /contas, só visível com família **e** pessoal. Folha "Em qual espaço?" ao **criar** em Tudo (categoria, conta manual, tag, projeto, conectar banco); em Tudo, **alterar/apagar** pede Meu ou Família (decisão do Célio: em Tudo só ver e criar).
   - **Ações**: `acoes.ts` (porta de entrada do navegador, com `criando`/`editando`) e `acoes-servidor.ts` (as ações 'use server'). **Ação nova entra em `acoes.ts`.**
3. **Parte 3, feita e aberta como PRs**:
   - **3a (PR #130)**: leituras filtradas pelo espaço. `lib/supabase/filtro-espaco.ts` (`comFiltroDeEspaco`: toda leitura ganha `casa_id in (...)`; `casas` e gravações passam direto) e `lib/supabase/leitura.ts` (`criarClienteDoEspaco`, usado nas telas e nas ações). Meu = só pessoal, Família = só família, Tudo = os dois. Com uma casa só, sem filtro. **Leitura nova deve usar `criarClienteDoEspaco`, não `criarClienteServidor`** (este fica para sessão/login).
   - **3b (PR #131, empilhado na 3a)**: "Tudo" sem contar duas vezes. `lib/financas/entre-espacos.ts` (`parearEntreEspacos`): saída e entrada do mesmo valor, em espaços diferentes, até 2 dias, só Pix/TED/DOC/transferência em conta corrente; o par vira "entre contas suas" em `listarTransacoes` **só quando os dados trazem mais de um espaço** (Tudo). Em Meu/Família isolados a transferência segue como movimento normal (decisão do Célio). Limite: é heurística; um Pix de terceiros de mesmo valor no mesmo intervalo também seria pareado em Tudo (só afeta somas de gasto/entrada; saldos não mudam). Evolução possível: poder desfazer um par; editar em Tudo pelo espaço do próprio item.
4. **1B, feita na homologação em 01/12 (PR da migration `20261201220000_casa_pessoal_de_cada_membro.sql`)**: `criar_casa_pessoal(user_id)` (uma por pessoa, só o dono é membro), gatilho que cria a pessoal de quem entrar numa casa de família e backfill dos membros atuais. Resultado na homologação: 3 casas pessoais (uma por login: `celio_ne`, `celio.gih` e `gihgaldinooliveira`), todas vazias; a família manteve as 241 movimentações. Teste: `supabase/tests/rls_casa_pessoal_de_cada_membro.sql` (passou em tudo). `celio.gih` é o login compartilhado de antes; a pessoal dele é vazia e inofensiva, e pode ser apagada se quiserem. **Produção: ainda não (só com "pode aplicar").** Convite de agora em diante: criar o usuário no painel e inserir em `casa_membros` da família; a pessoal nasce sozinha. **A 3b ainda precisa estar na main (PR #133).**
   - Conferir na homologação com a Giselle: criar algo em Meu, ver que não aparece em Família, e o "Tudo" somando.
5. Telas, testes e docs; um PR por parte.

6. **Parte 4, em andamento: definir o que é Meu e o que é da Família (mover itens).** Decisões do Célio: ao mover, as ligações entre espaços (tags, gastos de projeto) **se desfazem, com aviso e prévia antes**; categorias e regras da família são **copiadas** para o destino (a origem mantém as dela). Em etapas, um PR por etapa:
   - **M1, contas e cartões (feita, PR #135, na main)**: migration `20261201230000_mover_conta_de_espaco.sql` com `mover_conta_de_espaco(conta, destino, executar)`: com `executar = false` só **conta** o que mudaria (prévia); com `true` faz tudo ou nada. Acompanham a conta: movimentações, faturas, datas do cartão, importações, observações, ajustes de caixa, correções por compra e marcas de transferência. Desfaz: tags das compras, gasto de projeto e o cartão informado num pagamento de fatura quando ficariam em espaços diferentes. Recusa (mensagem clara) conta com saque ligado a outra conta (ex.: Dinheiro). Só o servidor chama (chave de serviço), depois de conferir que a pessoa é membro da casa da conta e do destino (`services/mover-espaco.ts`, `mover-espaco-repo.ts`; ações `previaMoverContaAcao`/`moverContaAcao`).
   - **A leitura dos bancos respeita o espaço da conta**: `salvarContas` mantém o `casa_id` de quem já existe e `sincronizacao.ts` grava movimentações e faturas na casa da conta (`casaDasContas`). Sem isso, a próxima leitura devolveria a conta movida para a família.
   - Tela: ☰ → Configurações → **Espaço de cada conta** (`/contas/configuracoes/espaco-das-contas`): lista as contas de todos os espaços, "Mover para…", mostra a prévia e pede **Confirmar**.
   - Em `tests/migrations.test.ts` há uma exceção nomeada para os dois `delete from` dessa função (tag_transacao e projeto_gastos); nenhum outro delete é aceito.
   - Teste SQL: `supabase/tests/rls_mover_conta_de_espaco.sql` (termina com erro de propósito, desfaz tudo). **Passou no banco local (PGlite) e na homologação: migration aplicada em 01/12 (com "pode aplicar") e teste rodado com tudo ok.** Na homologação, `previa_regras=3` e `previa_categorias=2` são esperados (somam as regras e a categoria reais da família); o teste desfez tudo e as 241 movimentações seguem. Na primeira tentativa o teste falhou por faltar `manual = true` nas movimentações falsas (corrigido). Produção: ainda não (só com "pode aplicar").
   - **M2, projetos (este PR, branch `feat/mover-projeto-de-espaco`, empilhado no PR #136)**: migration `20261201233000_mover_projeto_de_espaco.sql` com `mover_projeto_de_espaco(projeto, destino, executar)`: com `executar = false` só **conta** (prévia); com `true` faz tudo ou nada. Acompanham o projeto: itens, previsto por mês, notas do mês e links dos itens (com os escolhidos). **Desfaz todos os gastos reais ligados** (as compras ficam nas contas do espaço de origem), sempre com aviso e prévia antes do Confirmar. Qualquer status pode ser movido. Só o servidor chama (chave de serviço), depois de conferir que a pessoa é membro da casa do projeto e do destino (`services/mover-projeto.ts`, `mover-projeto-repo.ts`; ações `previaMoverProjetoAcao`/`moverProjetoAcao`, que não dependem do espaço ativo).
   - Tela: no projeto, ⋮ → Configurações → **Espaço do projeto** (`FormMoverProjeto`): mostra onde está, "Mover para…", a prévia (inclui quanto o projeto mostra de gasto) e **Confirmar**; depois volta para a lista de projetos. Só aparece quando a pessoa tem Família **e** Meu.
   - Em `tests/migrations.test.ts` há outra exceção nomeada, só para o `delete from public.projeto_gastos` dessa função.
   - Teste SQL: `supabase/tests/rls_mover_projeto_de_espaco.sql` (termina com erro de propósito, desfaz tudo). **Migration aplicada na homologação em 01/12 (com "pode aplicar") e teste rodado com tudo ok** (prévia não mexe; mover leva itens, previsto, notas e links; gasto ligado se desfaz e a compra continua na família; repetir, destino ou projeto inexistente e chamada pelo navegador são negados; nada sobrou). Os testes automáticos (vitest) passam. Falta conferir a tela na homologação com a Giselle. Produção: ainda não (só com "pode aplicar").
   - **Depois da M2: M3, investimentos** (categoria e histórico).
   - Ainda não faz: mover uma conexão inteira (o "Meu Pluggy" tem todos os bancos; por isso é por conta/cartão); mover saque ligado a outra conta (desfazer a marca antes).

### Regras que seguem valendo
- Trabalhar em homologação antes de produção; nenhuma migration nem mudança em dado real sem "pode aplicar" explícito.
- Nenhum segredo (Pluggy, chaves) em chat nem em código.
