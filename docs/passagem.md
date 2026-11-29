# Lev – gestão pessoal: passagem para a próxima conversa

Atualizada em 2026-11-29 (tarde, após a verificação das faturas). Substitui a versão de 27/11.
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

## Estado atual (2026-11-28)
- Repositório `celioNascimento/lev`. Stack: Next.js 16, React 19, TypeScript, Tailwind 4, Supabase, Vercel. Clone de trabalho: `/home/claude/lev` (pode não existir; clonar de novo).
- Supabase: organização "Lev - gestão pessoal", projeto `lev-homologacao` (`wnljqnsixssvyeochnud`). Todas as migrations aplicadas (inclui segundo fator no banco). Dados reais já sincronizados (214 transações, 32 investimentos na última conferência).
- Sincronização Pluggy (Meu Pluggy) funcionando: cron diário na Vercel.
- Telas prontas em `/contas`: **Mês**, **Cartão**, **Investimentos**, **Saúde** (renda, orçamento, reserva, peso do cartão), com categorias editáveis ("mudar todas as compras iguais?").
- Visual: Geist (padrão do PQF) e degradê no topo azul.
- Aba Mês: cards compactos de saldo das contas e fatura. Meses futuros (até 12) mostram previsão: parcelas lançadas + média das categorias sem parcelas + renda cadastrada.
- Extrato por conta (toque na conta), tela de Configurações (fatura + como contar o cartão), tela de Categorias (criar, renomear, apagar), menu hambúrguer de categorias na aba Cartão, card "Onde o dinheiro foi" recolhível.
- 261 testes passando; lint, tipos e build ok na última conferência.

### PRs empilhados (cada um sobre o anterior; o Célio faz o merge nesta ordem)
| PR | Branch | O que traz |
|---|---|---|
| #8 | `feat/financas-classificacao` | Classificação, resumo do mês, exclusões |
| #9 | `feat/tela-mes` | Primeira tela de Contas |
| #10 | `feat/contas-abas` | Abas Mês, Cartão, Investimentos |
| #11 | `feat/historico-e-parcelas` | Histórico de investimentos e parcelas (migration aplicada) |
| #12 | `feat/categorias-e-saude` | Categorias editáveis, renda, orçamento, aba Saúde (migration aplicada) |
| #13 | `feat/visual-geist-degrade` | Fonte Geist e degradê |
| #14 | `docs/arquitetura` | Documentação (arquitetura, módulos, passagem) |
| #15 | `feat/saldo-e-previsao` | Cards de saldo e fatura; previsão de meses futuros |
| #16 | `feat/fatura-caixa` | Visão "pelo caixa" do cartão, configuração da fatura, filtros maiores (migration `fatura_cartao` aplicada em homologação) |
| (novo) | `feat/extrato-config-categorias` | Extrato da conta, Configurações, Categorias, menu hambúrguer, card recolhível (migration `20261128191201_categorias_usuario_e_contar_fatura.sql` aplicada em homologação em 28/11) |
| (novo) | `feat/logo-e-apelido-banco` | Logo sem fundo no topo e menor no login; nomes curtos para bancos (migration `20261128192114_apelidos_banco.sql` aplicada em 28/11, RLS ok) |
| #21 a #23 | `feat/notas-e-ajustes` | Observação por compra, letras menores, sem seletor "Pelo caixa", correção do erro do Cartão (função passada do servidor para o cliente). Mesclados (migration `20261128221347_notas_transacao.sql` aplicada, RLS ok) |
| #24 | `feat/renomear-no-cartao` | Lápis para renomear o banco na lista de contas; sem o card "Pelo caixa" |
| (novo) | `feat/lancamentos-manuais` | Contas e lançamentos manuais (dinheiro). Migration `20261128225144_lancamentos_manuais.sql` aplicada em 28/11 (RLS e regras ok, dados intactos); precisa estar aplicada antes do merge porque o app lê a coluna `manual` |
| #27 | `feat/transferencias-internas` | Saque e Pix para a casa deixam de contar como gasto (botão "Não foi gasto?" no extrato). Migration `20261128230551_transferencias_internas.sql` aplicada em 28/11 (RLS e regras ok, dados intactos); precisa estar aplicada antes do merge porque o app lê a tabela |
| #28 | `feat/conferencia-saude` | Conferência permanente na aba Saúde (sem migration). Mesclado |
| (novo) | `feat/mes-pelo-caixa` | Aba Mês em 4 números pelo caixa (Entrou − Saiu − Fatura = Sobrou), botão "É renda" e pergunta "Conta paga em outubro ou novembro?". Migration `20261129000044_ajustes_caixa.sql` aplicada em 28/11 (RLS e regras ok, dados intactos); precisa estar aplicada antes do merge porque o app lê a tabela |
| (novo) | `feat/fatura-exata` | Fatura exata: o Célio digita o total do app por mês; o Lev compara com as compras e deixa marcar quais entram ou saem. Migration `20261129001253_fatura_exata.sql` aplicada em 28/11 (RLS e regras ok, dados intactos); precisa estar aplicada antes do merge porque o app lê as tabelas `faturas_mes` e `compras_fatura` |
| #32 | `feat/redesenho-cartao` | Redesenho do cartão: limite, barra, datas, status e faixa de faturas. Sem migration |
| #34 | `feat/visao-geral` | Aba Mês com 4 blocos (saldo, fatura, entrou, saiu). Sem migration |
| (novo) | `feat/varios-cartoes` | Lista de cartões + tela por cartão (`/contas/cartao/[id]`), datas por cartão, "de qual cartão?" no pagamento. Migration `20261129135410_varios_cartoes.sql` aplicada em 29/11; precisa estar aplicada antes do merge |
| (novo) | `fix/fatura-fechamento` | Correção dos valores das faturas: fechamento por fatura (digitado ou dia configurado), compra no dia do fechamento vai para a próxima (como o Nubank) e saldo do banco no topo do cartão. Sem migration; empilhado sobre `feat/varios-cartoes` |
| (novo) | `fix/faturas-bordas` | Verificação das faturas e correção das bordas: previsão de fatura futura soma as compras já feitas e as parcelas no mês da fatura (antes caíam um mês adiantadas); depois do fechamento vale o total digitado ou a soma do Lev, não o saldo do banco (aba Mês e Cartão); testes de que cada compra cai em uma única fatura. Sem migration; empilhado sobre `fix/fatura-fechamento` |
| #41 | `feat/mes-na-lista-cartoes` | Troca de mês também na lista de cartões (mês do vencimento; futuro = já comprometido). Sem migration; empilhado sobre `fix/faturas-bordas` |
| #43 | `feat/layout-cartao` | Layout da tela do cartão e da lista no estilo do app de referência (topo sem número grande, Limite/Em aberto/Disponível, atalhos Compras/Conferir/Faturas) e **Registrar pagamento** (marca a fatura como paga à mão). Migration `20261129180000_faturas_pagas.sql` aplicada em 29/11 (RLS ligado, 1 política de leitura, só SELECT para `authenticated`, dados intactos: 214 transações, 32 investimentos, 2 contas); precisa estar aplicada antes do merge (o app tolera a tabela ausente, mas não grava sem ela). Empilhado sobre `feat/mes-na-lista-cartoes` |
| (novo) | `feat/saldos-no-topo` | Topo da aba Mês com Saldo inicial / atual / previsto (previsto = atual − fatura ainda não paga) e limpeza dos textos pequenos nas abas Mês e Cartão. Sem migration; empilhado sobre `feat/layout-cartao` |
| (novo) | `feat/contas-em-lista` | Visão geral da aba Mês em lista: card Contas (com Total) e 4 blocos com ícone (Contas, Cartões de crédito, Receitas, Despesas). Sem migration; empilhado sobre `feat/saldos-no-topo` (#45) |
| (novo) | `feat/investimentos-por-categoria` | Aba Investimentos: total consolidado (com/sem valor aplicado) e seletor "Agrupar por" (tipo, instituição, minhas categorias, valor). Migration `20261129200000_categoria_investimento.sql` aplicada em 29/11 (RLS ligado, 1 política de leitura, só SELECT, dados intactos); precisa estar aplicada antes do merge. Parte da `main`, independente do #47 |
| (novo) | `feat/outra-conta` | "Faturas pagas" sai da aba Mês (vai para a tela do cartão); sincronização com vários bancos (`PLUGGY_ITEM_IDS`); "Total investido" sem o nome do banco. Sem migration |

Ordem de merge: `fix/fatura-fechamento` → #38 → #41 → #43 → #45 (`feat/saldos-no-topo`) → `feat/contas-em-lista` (#47); `feat/investimentos-por-categoria` é independente.

Depois do merge, conferir as telas com dados reais (login exige 2FA, então só o Célio vê).

## Antes de conectar o 2º banco (revisão de 29/11)
Como conectar: no Meu Pluggy, conectar o banco; copiar o Item ID dele; no Vercel (Production, Preview e Development) criar `PLUGGY_ITEM_IDS` com os ids separados por vírgula (o do Nubank + o novo). Nunca colar no chat.
Riscos conhecidos, ainda não resolvidos:
- **Renda em dobro:** hoje o salário chega no Nubank como "transferência da mesma pessoa" e o Célio marca **É renda**. Com o outro banco conectado, o salário aparece lá como entrada e a transferência para o Nubank vira "entre contas suas". Aí as marcas **É renda** antigas no Nubank passam a contar em dobro: desmarcar as dos meses que o outro banco cobrir.
- **Primeira leitura do novo banco** pega 90 dias; entradas e saídas aparecem no mês certo de uma vez. Conferir o saldo inicial/atual do topo da aba Mês depois.
- **Apelidos pelo nome do banco** (`apelidos_banco` usa `contas_bancarias.nome`): duas contas com o mesmo nome compartilham o apelido. Resolver com migration se acontecer.
- **Cartão do outro banco:** a aba Mês usa as datas do primeiro cartão para a conta da casa (`cartoes[0]`); cada cartão novo precisa do fechamento e vencimento na tela de Configurações.
- **Esposa:** continua exigindo mexer em `obterCasaId` (assume 1 casa). Fora deste PR.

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
- [ ] Merge dos PRs na ordem acima; conferir o preview da Vercel (fonte e degradê no celular).
- [ ] Conectar o outro banco (onde cai a renda) no Meu Pluggy.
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
- [x] As entradas "CAIXA ECONOMICA F" (R$ 1.558,26 em 01/09 e R$ 73,75 em 21/09) são saques do FGTS aniversário: entrada normal, não é salário.

**Para fechar extrato / configurações / categorias**
- [x] Migration `20261128191201_...` aplicada; RLS ok (membro_aal2=1, aal1=0, estranho=0, anon erro, escrita negada); advisors sem novidades; dados intactos (214 transações, 32 investimentos, 2 contas).
- [ ] Lembrar: só categorias criadas pelo usuário podem ser renomeadas/apagadas; o saldo do fim do dia no extrato é calculado.

**Do Claude (próximas conversas)**
- [ ] Confirmar que os avisos de `Date.now()` no build da Vercel sumiram.
- [ ] Multi-casa / esposa: ajustar `obterCasaId` e a conexão por pessoa.
- [ ] Ferramentas 2 (planejar obra ou compra) e 3 (veículo), em `lib/ferramentas.ts`.
- [ ] Dúvida em aberto: o nome "Lev" conflita com o assistente pessoal (Jarvis)? (ver `visao.md`)

## Como começar uma conversa nova
1. Ler esta doc, `arquitetura.md` e `modulos.md`.
2. `git clone` do repo e `git log` para ver em qual branch parou.
3. Conferir o que já foi mergeado antes de abrir novo PR (os PRs são empilhados).
4. Não depender de acesso externo no ambiente do Claude (Pluggy e Supabase em runtime não respondem de lá).
