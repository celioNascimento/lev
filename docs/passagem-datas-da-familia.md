# Passagem: datas da família e lembretes de aniversário

Frente aberta em 04/12/2026, depois de discussão com o Célio. Siga também `passagem-quadro-da-familia.md`, `passagem-home-atencao.md`, `passagem-presente-oculto.md`, `passagem-cadastro-da-familia.md` e `lgpd-inventario.md`.

## Decisões do Célio (04/12)
1. **Quem entra:** só quem tem login na família (adultos e filhos). Pessoas de fora (mãe, sogra, amigos) ficam para uma etapa futura.
2. **Aviso:** aparece na faixa "O que pede atenção" da home e por push. A pessoa **não recebe** o aviso do próprio aniversário nem o lembrete de presente dela.
3. **Escopo inicial:** aniversário de cada pessoa e aniversário de casamento. Outras datas importantes ficam para depois.
4. **Cadastro:** opcional, em "Meu perfil". Para o filho, o adulto autorizado a gerir informa a data dele.
5. **Dado guardado:** dia e mês obrigatórios quando a data é informada; **ano opcional** (com ele o Lev mostra a idade e sugere virar adulto aos 18).
6. **Quem vê o quê** (aceito em 04/12): adultos veem tudo (aniversários, aniversário de casamento, lembrete de presente); filhos e tablet veem só os aniversários da família (nome, dia e mês; **sem o ano**), nunca o lembrete de presente nem o aniversário de casamento.
7. **Antecedência** (aceito em 04/12): no dia, para todos; 7 dias antes, só para adultos, junto com o lembrete de presente.
8. **Push do filho:** o filho recebe push se ligar o aviso no próprio celular (cada pessoa liga o seu, como já é hoje). Sem push ligado, vê o aviso só dentro do app. **Interpretação minha ("concordo" sem resposta explícita): revisar com o Célio.**

## Camadas
- `lib/familia/datas.ts` (+ `.test.ts`): regra pura. `validarData` (dia/mês coerentes; ano opcional, de 1900 até hoje, 29/02 só em bissexto), `proximaOcorrencia`/`diasAte` (29/02 vira 28/02 em ano não bissexto), `idadeHoje`, `anosNaProxima`, `aniversariosParaAvisar` (nunca o do próprio), `avisoDoAniversario` (no dia / presente), `rotuloDaData` (nunca mostra o ano).
- Banco (migration `20261205030045_datas_da_familia.sql`, **aplicada na homologação em 05/12 com "pode aplicar"**):
  - `perfis_pessoa.nasc_dia`, `nasc_mes`, `nasc_ano` (nulos; dia e mês andam juntos; ano só com dia e mês; checks de dia do mês e 29/02). A leitura direta segue só da própria pessoa.
  - `datas_da_familia(p_casa)`: o que a família enxerga (nome, papel, dia, mês). **O ano só chega para adulto.** Só responde a membro (adulto ou filho com 2º fator, ou tablet), só para casa de família.
  - `casa_datas` (aniversário de casamento da casa; uma por tipo; leitura só de adulto com 2º fator, via `sou_membro_da_casa`; escrita só pelo servidor).
  - Teste de RLS: `supabase/tests/rls_datas_da_familia.sql` (rodado na homologação, tudo como esperado). `get_advisors`: só o aviso de sempre das funções de leitura da família (`datas_da_familia` entra na mesma lista de `membros_da_casa`, de propósito).
- `lib/privacidade/exportacao.ts`: `casa_datas` entra na lista de tabelas com `casa_id`; as colunas novas de `perfis_pessoa` saem no arquivo "Meus dados" (a lista de perfil lê a linha inteira).

## Divisão em PRs
1. **PR 1, dados (#209):** migration + regra pura + testes + exportação + inventário LGPD.
2. **PR 2, telas (#210):** "Meu perfil" (data própria, antigo "Meu nome"), data do filho por linha em `/familia` (**não** entra no formulário de cadastro do filho, para não mexer no `FilhoRepo`: possível evolução), aniversário de casamento em `/familia`. `services/datas-familia(.repo)`, ações `salvarMinhaDataAcao`, `salvarDataDoFilhoAcao`, `salvarCasamentoAcao`, hook `useFormData`, `FormDataDaFamilia`, `DatasDaCasa`.
3. **PR 3, aviso:** fonte `aniversario` (`lib/home/fontes.ts > itensDeAniversarios`, carregada em `AtencaoDaHome`; aparece em "Organizar a faixa" para todos os papéis). Push do dia: `lib/familia/aviso-aniversarios.ts` (puro), `services/aniversarios-avisos(.repo)`, cron `/api/cron/avisar-aniversarios` (8h05 de Brasília). O casamento avisa adultos no dia e 7 dias antes.

## Pendências / para revisar
- Decisão 8 (push do filho) segue como interpretação minha, à espera do Célio.
- Chaves VAPID: sem elas o push não sai (o aviso na home funciona igual).
- Pessoas de fora da família e outras datas: etapa futura.

## LGPD
- Data de nascimento de filho é dado de menor: entra com o aceite do adulto responsável (art. 14), já registrado no cadastro do filho.
- `lgpd-inventario.md` atualizado (linhas de `perfis_pessoa` e `casa_datas`).
- Push (FCM, fora do Brasil): o texto traz só "Aniversário de <nome> hoje", sem dado financeiro.
- Na exclusão de conta a data some junto com o perfil (`on delete cascade` do login); a data de casamento fica com a casa e perde só o "atualizado por".
- Fora do escopo por ora: saúde, escola, CPF/RG, endereço. Só entram com uma função concreta que os use.

## Planos do casal com o Muse (13/12, discussão com o Célio)
Roteiro em 3 PRs; as duas primeiras estão feitas, sem migration; a 3 também (branch `feat/muse-plano-com-valor`, migration aditiva aplicada só na homologação em 13/12):
1. **Avisos do casamento aos 30 e 14 dias** (push, só adultos, mesmo cron das 8h05). A home segue com 7 dias.
2. **`GET /api/muse/datas`**: o Muse lê aniversários dos outros adultos e o de casamento (sem ano, sem filhos, sem o do próprio dono da chave) e lembra do presente com antecedência (`lembrarPresente` a até 30 dias). Presente oculto nunca é lido.
3. **Plano com valor**: `POST /api/muse/agenda/pedidos-plano` (chave com escopo agenda) com `titulo`, `dia`, `horaInicio?`, `horaFim?`, `local?`, `valor` (número, até 2 casas) e `grupo` (categoria que exista no Levia; sem subcategoria, sem repetição). É uma ação nova, `plano`, no `muse_pedidos`; o Muse só deixa o pedido pendente (24 h).
   - **Quem vê é escolhido pelo dono ao confirmar** (Configurações › Muse): "Só eu (surpresa)" ou "Os dois adultos". O padrão é "Só eu"; qualquer valor estranho também vira "Só eu". O compromisso nasce sempre **só de adultos**: filho nunca vê plano com valor.
   - "Só eu" = só quem criou fica convidado (`soOCriador`), então o outro adulto não vê nada na agenda, no Muse dele, nas análises nem nos avisos (tudo isso já respeita os convites).
   - Ao confirmar, o app cria o compromisso e grava o custo previsto (`salvarCusto`, com a sessão do dono). Se o custo falhar, o compromisso recém-criado é apagado e o pedido volta a pendente.
   - Se a Giselle marcar algo no mesmo horário, não há alerta (decisão do Célio: aceita o risco). O custo previsto não entra em nenhum total do mês: só aparece na linha do compromisso. O Muse continua **sem ler** o custo dos compromissos que já existem.
   - Migration `20261213220000_muse_pedidos_plano`: só refaz os dois checks de `muse_pedidos` (ação `plano` e os campos dela). Sem tabela, coluna nem política nova. Teste do banco: `supabase/tests/rls_muse_pedidos_plano.sql`. **Produção ainda não** (precisa de "pode aplicar").
- Giselle recebe os avisos pelo celular dela; sugestão de plano só chega a ela quando tiver chave própria do Muse.

## Regras que seguem valendo
- Homologação antes de produção; nenhuma migration nem dado real sem "pode aplicar" explícito.
- Nenhum segredo em chat nem em código.
