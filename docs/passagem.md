# Lev – gestão pessoal: passagem para a próxima conversa

Atualizada em 2026-12-01 (tarde; Projetos e Orçamentos atualizados, o resto segue como em 29/11). Substitui a versão anterior.
Cole este arquivo na primeira mensagem de uma conversa nova (ou deixe no Project "Lev"). Para entender o código, leia [`arquitetura.md`](arquitetura.md) e [`modulos.md`](modulos.md).

## O que é
Site de gestão financeira da casa, só para o Célio e a esposa (por ora). Web, instalável como app (PWA). Pode se integrar ao PQF no futuro.
Princípio: sem números que ninguém entende; só o relevante, em linguagem simples; conduzir o usuário pela mão.

## Regras de trabalho do Célio
- Consultar a documentação. Tirar todas as dúvidas antes de propor solução (evitar retrabalho).
- Português simples; arquivos completos em vez de diffs parciais; separar services (banco), hooks (estado) e componentes (tela).
- Testes automatizados sempre. Só **homologação** (não existe produção do Lev).
- Migration ou dados reais só com **"pode aplicar"** explícito. Perguntar "pode empurrar?" antes de push. Quem faz merge é o Célio.
- Nunca pedir nem aceitar segredos no chat (Pluggy, chaves) nem colocar em código.
- Avisar quando for hora de abrir conversa nova, já com esta doc pronta.
- Commits terminam com as linhas `Co-Authored-By` e `Claude-Session` indicadas pelo sistema.

## Estado atual (2026-11-29)
- Repositório `celioNascimento/lev`. Stack: Next.js 16, React 19, TypeScript, Tailwind 4, Supabase, Vercel. Clone de trabalho: `/home/claude/lev` (pode não existir; clonar de novo).
- Supabase: organização "Lev - gestão pessoal", projeto `lev-homologacao` (`wnljqnsixssvyeochnud`). Todas as migrations aplicadas (inclui segundo fator no banco). Dados reais já sincronizados (214 transações, 32 investimentos na última conferência).
- Sincronização Pluggy (Meu Pluggy) funcionando: cron diário na Vercel.
- Telas prontas em `/contas`: **Mês**, **Cartão**, **Investimentos**, **Saúde** (renda, orçamento, reserva, peso do cartão), com categorias editáveis ("mudar todas as compras iguais?").
- Visual: Geist (padrão do PQF). **Cabeçalho limpo e sem marca nos módulos, com temas claro/escuro** (branch `feat/cabecalho-limpo-e-temas`, ver `modulos.md` seção 11); o degradê azul no topo saiu.
- Aba Mês: cards compactos de saldo das contas e fatura. Meses futuros (até 12) mostram previsão: parcelas lançadas + média das categorias sem parcelas + renda cadastrada.
- Extrato por conta (toque na conta), tela de Configurações (fatura + como contar o cartão), tela de Categorias (criar, renomear, apagar), menu hambúrguer de categorias na aba Cartão, card "Onde o dinheiro foi" recolhível.
- 567 testes passando; lint, tipos e build ok na última conferência (29/11).
- **Módulo 2, Projetos (`/projetos`), entrega 1 completa e na `main`** (projeto, itens com previsto por mês, links e opções com preço, plano por mês com notas, zona de perigo, cabeçalho padrão com configurações numa folha). Migrations de Projetos todas aplicadas e testadas (RLS) em homologação; nenhuma pendente. **Entrega 2 (gastos reais marcados) mesclada (#119); entrega 3 (previsão) pronta na branch `feat/projetos-previsao`**, ver `projetos.md`.
- **Orçamentos (tetos por categoria e subcategoria):** PR #117 (`feat/orcamentos-subcategorias`) **mesclado na `main`** (01/12); falta o Célio testar a tela de verdade; migrations `tags`, `subcategorias` e `orcamentos_subcategoria` já aplicadas em homologação. Detalhes em [`passagem-orcamentos.md`](passagem-orcamentos.md).

### PRs
**Todos os PRs da fila (#8 a #50) já foram mesclados na `main` (último: #50, `feat/outra-conta`, 29/11 17:27).** Cada um está descrito no próprio PR; o que cada módulo faz está em [`modulos.md`](modulos.md). Todas as migrations estão aplicadas em homologação.

Em andamento (empilhados): #54 `feat/adicionar-banco-meu-pluggy` (remove o widget, Atualizar agora), #55 `feat/item-id-na-tela` (campo do Item ID e remover) e `feat/dashboard-pluggy` (botão para o dashboard do Pluggy; ainda sem PR). PRs #51, #52 (carga automática) e #53 (erro do Pluggy mais claro) já estão na `main`.

Depois do merge, conferir as telas com dados reais (login exige 2FA, então só o Célio vê).

## Antes de conectar o 2º banco (revisão de 29/11)
Como adicionar um banco: em Configurações, "Conectar no dashboard do Pluggy" abre a página demo da aplicação; conecte lá, copie o Item ID da URL e cole no campo do Lev (ver abaixo). Pela Vercel, ainda dá para somar o id em `PLUGGY_ITEM_IDS`. Nunca colar no chat.
Riscos conhecidos, ainda não resolvidos:
- **Renda em dobro:** hoje o salário chega no Nubank como "transferência da mesma pessoa" e o Célio marca **É renda**. Com o outro banco conectado, o salário aparece lá como entrada e a transferência para o Nubank vira "entre contas suas". Aí as marcas **É renda** antigas no Nubank passam a contar em dobro: desmarcar as dos meses que o outro banco cobrir.
- **Primeira leitura do novo banco** pega 90 dias; entradas e saídas aparecem no mês certo de uma vez. Conferir o saldo inicial/atual do topo da aba Mês depois.
- **Apelidos pelo nome do banco** (`apelidos_banco` usa `contas_bancarias.nome`): duas contas com o mesmo nome compartilham o apelido. Resolver com migration se acontecer.
- **Cartão do outro banco:** a aba Mês usa as datas do primeiro cartão para a conta da casa (`cartoes[0]`); cada cartão novo precisa do fechamento e vencimento na tela de Configurações.
- **Esposa:** continua exigindo mexer em `obterCasaId` (assume 1 casa). Fora deste PR.

### Decisões de 29/11 para o 2º banco (ainda por construir, depois de conectar)
Ordem combinada: o Célio conecta o outro banco; o Claude lê os dados reais (só leitura) e calibra com exemplos de verdade.
- **Salário:** detectar o par sozinho (saída num banco + entrada no outro, valor e data próximos, até 3 dias) e tratar como "entre contas suas"; a renda passa a ser a entrada original. Se o valor do par nem sempre for igual (o Célio não sabe), calibrar a tolerância com os dados reais.
- **Marcas "É renda" antigas** no Nubank: o Lev passa a ignorá-las nos meses que o outro banco cobrir (sem apagar nada).
- **Apelidos:** trocar a chave de `apelidos_banco` para o id da conta (migration nova, só com "pode aplicar"; migrar os apelidos atuais pelo nome).
- **Cartão do outro banco** (existe, mas não é usado): esconder da lista, do total e do limite enquanto não tiver compras.
- **Renda da Giselle:** vale o que o Pluggy trouxer; sem tratamento manual por ora.

### Adicionar banco e carga automática
- O widget do Pluggy foi removido (pedir o token falhava sempre: "não foi possível falar com o Pluggy"; nunca se soube a causa, a mensagem passou a separar tempo esgotado de falha de rede, PR #53). O botão abre o dashboard do Pluggy e **Atualizar agora** lê tudo em segundo plano (`after()`), sem a pessoa esperar; a tela se recarrega por cerca de 1 minuto.
- Conexões guardadas em `conexoes_bancarias` continuam valendo. Na primeira leitura, se o Pluggy ainda lê o banco (UPDATING/LOGIN_IN_PROGRESS), o Lev não marca como lida (`aguardando_pluggy`) e o cron `/api/cron/sincronizar-pendentes` (a cada 10 min, Vercel Pro) repete até dar certo. Configurações mostra o estado de cada banco (Carregando / Pronto / Reconectar / vencida).
- **Como conectar um banco ou corretora (29/11, noite):** o Meu Pluggy (meu.pluggy.ai) NÃO serve: o que se conecta lá não aparece como item da aplicação (ex.: uma corretora só apareceu no overview do Meu Pluggy). Vale o **dashboard do Pluggy**, página demo da aplicação (`dashboard.pluggy.ai/applications/<id>/demo`): conectar lá, copiar o `itemId=` da URL e colar no Lev. O endereço fica na variável `PLUGGY_DASHBOARD_URL` na Vercel (sem o `?itemId=`; Production, Preview e Development); sem ela o botão não aparece e a tela avisa.
- **Item ID colado no app** (branch `feat/item-id-na-tela`, aceita também o endereço inteiro da página): campo "Já tem o Item ID?" em Configurações; o servidor confere no Pluggy e guarda em `conexoes_bancarias` (sem mexer na Vercel). **Remover** só aparece para conexão que nunca carregou (sem leitura e sem contas) e que não vem das variáveis da Vercel; o banco apaga em cascata contas/lançamentos/investimentos da conexão (`on delete cascade`), por isso nada que já carregou pode ser removido por aqui. Parar de ler um banco já carregado exigiria migration (coluna nova) e não foi feito.
- As variáveis `PLUGGY_ITEM_ID(S)` continuam obrigatórias por ora (o Nubank vem delas).

## Achados sobre os dados (para não redescobrir)
- A renda quase não está na conta conectada: chega como "transferência da mesma pessoa" de outro banco → o Célio vai conectar o outro banco no Meu Pluggy.
- Esposa: precisa do próprio Meu Pluggy e de ajuste em `obterCasaId` (hoje assume uma casa e um item).
- Fundo Nu Reserva Imediata (~R$ 10 mil) e BDR sem `valor_aplicado`: o lucro é calculado só nos 30 de 32 itens.
- Cartão (conferido em 28/11): as 151 compras vêm todas como PENDING, sem `billId`, sem campos de parcela; a tabela de faturas está vazia; a conta do cartão não traz fechamento/vencimento. O Pluggy passou a enviar `billForecastDate` ("AAAA-MM") e `billClosingDate` só em conexões criadas depois de agosto/2026. Pagamentos da fatura na conta: 01/09, 03/10 e 31/10. Fecha no último dia do mês e vence dia 7 (informado pelo Célio); sobram ~R$ 1.850 acima da fatura sem explicação (parcelas futuras ou compras ainda não faturadas).
- Verificação das faturas (29/11, só leitura): com fechamento dia 30 o Lev reproduz exatamente as faturas pagas (outubro = compras de 30/08 a 28/09; novembro = 30/09 a 29/10) e a soma das faturas bate com a soma das compras. O banco estava com "fecha no último dia" (novembro saía R$ 284,35 a mais, as compras de 30/10); em 29/11 foi gravado `config_cartao.dia_fechamento = 30` na homologação (com "pode aplicar"). Para meses sem fechamento digitado vale o dia 30 (fevereiro: último dia).
- Conferido com o OFX da fatura de dezembro (29/11): o Nubank fecha em dias diferentes a cada mês (novembro em 30/10, dezembro em 30/11) e a compra no dia do fechamento vai para a próxima. As datas do OFX vêm 1 dia depois das do Pluggy (data de lançamento). Diferenças restantes são normais: compras do dia anterior que o Pluggy ainda não sincronizou (sync diário) e valores provisórios (ex.: compra internacional, 20,00 antes do IOF e câmbio, 119,49 final).
- Parcelas: só preenchem após a próxima sincronização de cada compra (relê 15 dias).
- A reserva de emergência ignora agosto (primeiro mês parcial).
- A evolução de investimentos precisa de 2 ou mais fotos diárias.

- Varredura de 28/11 nos 214 lançamentos: sem sinal incoerente, valor zero, data futura ou categoria sem mapa; sem datas "à meia-noite". As 4 compras de R$ 18,80 na Viacampo (19–22/11) são reais (o Célio confirmou). Todas as compras do cartão vêm PENDING: se o Pluggy trocar o id ao efetivar, pode duplicar; observar nas próximas sincronizações. Compras do cartão menos pagamentos não fecham com o saldo (faltam ~R$ 2.889): provável resto da fatura de agosto, de antes da janela de dados.

## Pendências
**Do Célio**
- [x] Merge dos PRs da fila (feito em 29/11).
- [ ] Criar a variável `PLUGGY_DASHBOARD_URL` na Vercel (endereço da página demo da aplicação no dashboard do Pluggy, sem o `?itemId=`; Production, Preview e Development).
- [ ] Conectar o banco/corretora no dashboard do Pluggy, copiar o `itemId=` da URL e colar em Configurações → "Já tem o Item ID?".
- [ ] Conectar o outro banco (onde cai a renda) do mesmo jeito.
- [ ] Tornar o repositório privado, se ainda não for.
- [ ] Ligar a proteção contra senhas vazadas no Supabase (Auth → Settings); é o único alerta de segurança aberto.
- [ ] Exportar os dados de tempos em tempos (plano grátis).
- [ ] Confirmar no Vercel que as variáveis valem para Production, Preview e Development.

**Para fechar a visão "pelo caixa"**
- [x] Migration `20261128183931_fatura_cartao.sql` aplicada em homologação em 28/11; teste de RLS ok (membro_aal2=1, aal1=0, estranho=0, anon erro, escrita negada); dados intactos (214 transações, 32 investimentos).
- [ ] Depois da próxima sincronização, conferir se `fatura_mes_previsto` veio preenchido e se o mês bate com a data de vencimento (a semântica exata do `billForecastDate` ainda não foi verificada; se vier o mês de fechamento, e não o de vencimento, ajustar `mesDoCaixa`).
- [x] Bug corrigido: `upsert` com `onConflict` não funciona nos índices únicos parciais de `regras_categoria` (erro "no unique or exclusion constraint matching the ON CONFLICT"); agora `gravarRegra` atualiza e, se não houver, cria. Evitar `upsert` em índice parcial.
- [x] Fechamento (dia 30) e vencimento (dia 7) gravados na homologação em 29/11. Falta o Célio, todo mês, conferir o dia de fechamento no app do cartão e digitar a fatura em "Conferir com o app do cartão" quando o dia for outro (ex.: janeiro e fevereiro).

**Próximos passos combinados (ordem: manuais, fatura exata, redesenho do Cartão)**
- [x] Lançamentos manuais: migration aplicada e testada em 28/11 (214 transações, 32 investimentos, 2 contas); falta o Célio conferir a tela com dados reais.
- [x] Decisões de 28/11: o cartão conta sempre pelo vencimento (nunca no mês da compra); o salário vira renda com "É renda"; limite e datas do cartão vêm do Pluggy quando houver, e manuais quando não houver; fatura exata: o Célio digita o total do app e a tabela nova guarda total/fechamento/vencimento por mês (migration futura, só com "pode aplicar"). Fatura atual no app: R$ 3.402,86 (Pluggy: 3.405,96).
- [x] Fatura exata (tela pronta em `feat/fatura-exata`, falta o Célio testar com dados reais): o Célio digita todo mês o total da fatura do app (fechamento e vencimento); o Lev compara com as compras, mostra a diferença e deixa marcar quais compras entram ou saem daquele mês. Sem CSV por enquanto. Só há o cartão Nubank.
- [x] Redesenho do Cartão e Visão geral feitos (PR #32 e #34). Vários cartões em andamento (`feat/varios-cartoes`). Falta: orçamentos por categoria e tabela de contas. (card com limite, em aberto e disponível em barra, fechamento, vencimento, status Aberta/Fechada) e depois visão geral, orçamentos por categoria e tabela de contas, usando as imagens de referência como norte (sem copiar).
- [x] Saque contava em dobro: resolvido com o botão "Foi um saque" no extrato (marca a saída e cria a entrada no Dinheiro). Pix para a Giselle: o Célio marca a pessoa uma vez em "Não foi gasto?" e todos os Pix com esse nome saem dos gastos.
- [x] Conferência permanente na aba Saúde (branch `feat/conferencia-saude`, sem migration): repetidos, sinal, valor zerado, data futura, pagamento sem par. Os 2 pares Viacampo (R$ 18,80 em 19 e 22/11) vão aparecer; para sair da lista, escrever uma observação em uma das compras.
- [x] Lançamento à mão × banco (12/12/2026): PRs #249 (lib pura, mesclada), #250 (função e serviço; migration `20261212200000_conciliacao_manual_banco` **aplicada em homologação** em 12/12, teste de RLS ok), #251 (cartão na Conferência), #252 (aviso no Início), #253 (aviso ao lançar à mão), empilhadas; o Célio faz o merge na ordem. Detalhe em [`passagem-conciliacao-manual-banco.md`](passagem-conciliacao-manual-banco.md) e em `modulos.md`.
- [x] As entradas "CAIXA ECONOMICA F" (R$ 1.558,26 em 01/09 e R$ 73,75 em 21/09) são saques do FGTS aniversário: entrada normal, não é salário.

**Para fechar extrato / configurações / categorias**
- [x] Migration `20261128191201_...` aplicada; RLS ok (membro_aal2=1, aal1=0, estranho=0, anon erro, escrita negada); advisors sem novidades; dados intactos (214 transações, 32 investimentos, 2 contas).
- [ ] Lembrar: só categorias criadas pelo usuário podem ser renomeadas/apagadas; o saldo do fim do dia no extrato é calculado.

**Do Claude (próximas conversas)**
- [ ] 2º banco, depois que o Célio conectar: ler os dados reais (só leitura), detectar o par do salário, ignorar as marcas "É renda" antigas nos meses cobertos, esconder cartão sem compras, trocar a chave dos apelidos para o id da conta (ver "Decisões de 29/11").
- [ ] Confirmar que os avisos de `Date.now()` no build da Vercel sumiram.
- [ ] Multi-casa / esposa: ajustar `obterCasaId` e a conexão por pessoa.
- [ ] Ferramenta 2, **Projetos e planejamento**: plano e decisões em [`projetos.md`](projetos.md). Entrega 1 completa e na `main` (ver "Estado" em `projetos.md`). Entregas 2 e 3 prontas (a 3 aguardando teste e merge). **Próxima: entrega 4 (etapas e prazos)**; depois 5) cotações, links e meta.
- [ ] Ferramenta 3 (veículo), em `lib/ferramentas.ts`.
- [ ] Dúvida em aberto: o nome "Lev" conflita com o assistente pessoal (Jarvis)? (ver `visao.md`)

## Como começar uma conversa nova
0c. **Avisos de tudo o que é útil (13/12):** chave "Casa e família" feita (convite novo, tarefa e lembrete passados para a pessoa, pedidos de permissão, prazo de tarefas e lembretes no resumo das 8h, lembrete com hora avisa na hora marcada e compromisso do Muse avisa os convidados na hora; migration `avisos_casa` aplicada na homologação, PR 3 sem migration). Próximo: grupos Cartão e orçamento, Vencimentos, Muse e sistema. Ler [`passagem-avisos-casa-familia.md`](passagem-avisos-casa-familia.md).
0b. **Avisos de compromissos no celular (13/12):** 1 hora antes, resumo das 8h (junto com as contas) e véspera às 20h, com chaves por pessoa; PRs 1 a 3 (#274 a #276) na main e migration aplicada na homologação; PR 4 (docs). Próximo: teste real no celular do Célio. Ler [`passagem-avisos-compromissos.md`](passagem-avisos-compromissos.md).
0c. **Análises (13/12):** tela `/analises` no ☰ e rota `GET /api/muse/analise`, calculadas por regras (atenção, mês contra mês, próximos 7 dias, frases); 3 PRs de código + docs, sem migration. Depois: tela redesenhada em abas e **balanço semanal no celular** (domingo 20h, PR `feat/balanco-semanal`, sem migration). Próximo: conferir na homologação e pedir ao Muse. Ler [`passagem-analises.md`](passagem-analises.md).
0a. **Muse (12/12):** leitura pelo agente da Meta (#255 a #259), criar/excluir compromissos com confirmação no Levia (PRs 1 a 4 da agenda, até a #267) e, com o orçamento, leituras de orçamento/gasto por categoria/previsão/impacto, custo previsto no compromisso e conta a pagar proposta pelo Muse (#269 a #272) gasto proposto pelo Muse (PRs 1 a 4 de `passagem-muse-gasto.md`) e km, abastecimento, serviço e vencimento de veículo propostos pelo Muse (#306 a #308, `passagem-muse-veiculos-escrita.md`) prontos no código; migrations aplicadas na homologação. Próximo: teste real no Muse (chave com escopo agenda) e texto de privacidade. Ler [`passagem-muse.md`](passagem-muse.md), [`passagem-muse-agenda.md`](passagem-muse-agenda.md) e [`passagem-muse-orcamento.md`](passagem-muse-orcamento.md). Esta passagem tem o resto do contexto de 01/12; as frentes mais novas têm a própria `passagem-*.md`.
0. **Próximo trabalho combinado: testar a entrega 3 do módulo Projetos (linha "Projetos" na previsão) e, depois do merge, começar a entrega 4 (etapas e prazos).** Ler `projetos.md` (seções "Entrega 3" e as entregas) e `passagem-projetos-previsao.md`. Migration nova só com "pode aplicar"; push só com "pode empurrar".
1. Ler esta doc, `arquitetura.md` e `modulos.md`.
2. `git clone` do repo e `git log` para ver em qual branch parou.
3. Conferir o que já foi mergeado antes de abrir novo PR (os PRs são empilhados).
4. Não depender de acesso externo no ambiente do Claude (Pluggy e Supabase em runtime não respondem de lá).
