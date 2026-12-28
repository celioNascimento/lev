# Mapa dos módulos do Lev

Atualizado em 2026-11-30 (acrescenta 4g, Hora nos lançamentos). Para cada módulo: tela → componente → hook → service → lib → tabelas → testes.
A regra das camadas está em [`arquitetura.md`](arquitetura.md). Testes ficam ao lado do arquivo (`x.test.ts`), salvo os indicados.

## 1. Entrada e segurança (login + segundo fator)

| Camada | Arquivos |
|---|---|
| Rotas (`app/`) | `entrar/page.tsx`, `verificar/page.tsx`, `seguranca/configurar/page.tsx`, `page.tsx` (home) |
| Rota de proteção | `proxy.ts` (aplica as regras de `lib/auth/rotas.ts`) |
| Telas | `components/TelaEntrar`, `TelaVerificar`, `TelaConfigurarAparelho`, `Logo` |
| Formulários | `FormularioEntrar`, `FormularioCodigo`, `CampoSenha`, `ConfigurarAparelho`, `BotaoSair` |
| Hooks | `useEntrar`, `useVerificacao`, `useCadastroAparelho` |
| Services | `services/autenticacao.ts` (`entrarComSenha`, `sair`), `services/segundoFator.ts` (cadastrar aparelho, verificar código) |
| Lib | `lib/auth/rotas.ts` (quem vai para onde), `sessao.ts` (`obterUsuarioAtual`), `validacao.ts`, `codigo.ts`, `mensagens.ts` (erros em português) |
| Banco | `casas`, `casa_membros`; função `sou_membro_da_casa` |
| Testes | os `.test.ts(x)` ao lado; `proxy.test.ts`; `tests/e2e/entrar.spec.ts`, `home.spec.ts` |

Fluxo: sem login → `/entrar`; senha ok sem aparelho → `/seguranca/configurar`; senha ok com aparelho → `/verificar`; senha + código → abre.

## 2. Home

| Camada | Arquivos |
|---|---|
| Rota | `app/page.tsx` |
| Componentes | `CabecalhoHome` (barra com ☰), `AreaProtegida` (sessão no servidor, aviso de segundo aparelho), `HomeResumo` (carrega os dados do resumo, atrás de `Suspense`), `ResumoHome` (desenho), `ListaDeCards` (as ferramentas, seção 20) |
| Lib | `lib/ferramentas.ts` (lista das ferramentas; `disponivel` e `href`); `lib/projetos/resumo-home.ts` (`resumoProjetosHome`) |

**Resumo no topo (feat/home-resumo, 01/12; redesenhada em feat/home-elegante, 01/12):** a tela abre com a barra dos módulos (`CabecalhoHome`: ☰ com Início, Contas, Projetos, Configurações, Cadastrar outro aparelho (`/seguranca/configurar`), tema e Sair; título "Início"). Abaixo, até quatro blocos compactos 2x2, o mesmo `Bloco` da tela de Contas: Contas (saldo total), Fatura em aberto (a mesma conta da aba Mês), Investimentos (total) e "Falta nos projetos" (o que ainda deve sair neste mês, por item, nunca negativo, mesma regra da previsão). Cada bloco leva à sua tela. Depois, o card "Projetos ativos" com uma linha por projeto (planejando ou andando): gasto de previsto, "Falta" ou "Passou". No fim, as ferramentas no modelo de lista (um card "Ferramentas", uma linha por ferramenta com ícone, nome, descrição e seta; "Em breve" sem link; `listaDasFerramentas` em `lib/ferramentas.ts`). O aviso do segundo aparelho é uma faixa pequena; o "Você entrou como" e o botão Sair saíram da tela (o Sair está no ☰). Quem não tem conta, cartão, investimento ou projeto não vê o bloco. Cada pedaço lê à parte: se um falhar (ex.: tabela ausente), some do resumo e a home abre normal. Lê dois anos de compras só quando há projeto ativo. A "próxima etapa ou prazo" entra com a entrega 4 (etapas). Testes: `resumo-home.test.ts`, `ResumoHome.test.tsx`, `lib/ferramentas.test.ts`, `CabecalhoHome.test.tsx`.

## 3. Contas: aba "Mês" (`/contas`)

| Camada | Arquivos |
|---|---|
| Rota | `app/contas/page.tsx`, `layout.tsx` (fundo, barra de abas, `pb-24`) |
| Loader (servidor) | `components/ContasDoMes.tsx` |
| Desenho | `PainelMes`, `VisaoGeral` (4 blocos: saldo das contas, que abre a lista por conta, fatura do mês, entrou e saiu da conta), `CabecalhoAzul`, `BarraAbas`, `EsqueletoContas`, `EditorCategoria` (lista "Para revisar") |
| Hooks | `useEditorCategoria`, `useAlternar` (abre/fecha a lista de contas) |
| Services | `financas-repo.ts` (`listarTransacoes`, `listarCartoes`, `listarContas`), `personalizacao-repo.ts` (`listarRegras`) |
| Lib (`lib/financas/`) | `tipos.ts`, `categorias.ts`, `classificar.ts`, `resumo-mes.ts` (`resumoDoMes`), `painel.ts` (`montarPainel`), `periodo.ts`, `formatar.ts` (`formatarAtualizacao`) |
| Banco | `transacoes_bancarias`, `contas_bancarias`, `regras_categoria` |
| Banco extra | `contas_bancarias` (saldo das contas BANK, da última sincronização) |
| Testes | `lib/financas/financas.test.ts`, `painel.test.ts`, `periodo.test.ts`; `components/PainelMes.test.tsx`, `VisaoGeral.test.tsx`, `BarraAbas.test.tsx` |

### 3e. Mês em 4 números, pelo caixa (`lib/financas/caixa.ts`)

O topo da aba Mês mostra **Entrou − Saiu da conta − Fatura = Sobrou**, num card "Como chegamos nisso". O cartão nunca entra no mês da compra: entra a fatura, no mês em que vence.
- **Entrou**: entradas das contas do banco (inclusive lançamentos manuais), sem resgates, sem movimento entre contas suas e sem o saque que vira "Dinheiro". O salário chega como "transferência da mesma pessoa"; vira renda com o botão **"É renda"** no extrato (`MarcarRenda`, tabela `ajustes_caixa` tipo `renda`).
- **Saiu da conta**: gastos das contas (débito, Pix, boletos, dinheiro lançado à mão); sem pagamento de fatura.
- **Fatura**: os pagamentos de fatura que contam naquele mês. Mês sugerido = vencimento mais próximo do dia do pagamento (pago 31/10, vence dia 7 → novembro). A pessoa responde **"Conta paga em outubro ou novembro?"** (`PagamentosFatura`, `escolherMesFaturaAcao`, `ajustes_caixa` tipo `mes_fatura`; só vale o mês do pagamento ou o seguinte). Sem pagamento e sendo o mês da fatura aberta, mostra a fatura em aberto (saldo do cartão no Pluggy; depois será o total digitado do app).
- Camadas: lib `caixa.ts` (`resumoCaixa`, `pagamentosDeFatura`, `mesSugeridoDoPagamento`), service `services/caixa.ts` + `caixa-repo.ts`, ações `marcarRendaAcao`, `desmarcarRendaAcao`, `escolherMesFaturaAcao`, hook `useAcaoRapida`, `listarAjustesCaixa` em `financas-repo.ts` (aplica `renda` e `mesFatura` em `listarTransacoes`).
- A lista "Onde o dinheiro foi" continua por categoria, com a compra do cartão no mês da fatura (3a). Em Configurações não há mais escolha de "contar o cartão": é sempre pelo vencimento.
- Testes: `caixa.test.ts`, `services/caixa.test.ts`, `MarcarRenda.test.tsx`, `PagamentosFatura.test.tsx`, `PainelMes.test.tsx`; RLS em `supabase/tests/rls_ajustes_caixa.sql`.

### 3g. "Faturas pagas" saiu da aba Mês (feat/outra-conta)
O card "Faturas pagas" e a pergunta "Conta paga em outubro ou novembro?" (`PagamentosFatura`) agora ficam na **tela do cartão** (`/contas/cartao/[id]`), abaixo dos atalhos. `ContasDoCartao` calcula os pagamentos do mês (`pagamentosDeFatura`, só os deste cartão ou ainda sem cartão) e passa `pagamentos` e `opcoesCartao` ao `PainelCartao`. Nada muda no cálculo do caixa.

### 3f. Saldos no topo da aba Mês (feat/saldos-no-topo)

O topo azul da aba Mês deixou de mostrar "Sobrou/Faltou no mês" e passou a mostrar **três saldos lado a lado**: **Saldo inicial** (esquerda), **Saldo atual** (meio) e **Saldo previsto** (direita). "Sobrou/Faltou" continua dentro de "Como chegamos nisso".
- **Inicial** = saldo de hoje das contas (banco + manuais) menos tudo o que se movimentou desde o dia 1º do mês escolhido. Sai das movimentações já lidas (mesmo critério do extrato), sem tabela nova. Só movimentações de conta (não do cartão) entram; o pagamento da fatura é saída da conta e entra.
- **Atual** = soma dos saldos de hoje. **Previsto** = atual − a fatura em aberto que ainda não foi paga (no banco ou à mão); não prevê renda nem gastos. Pode ficar negativo (vermelho).
- Mês que já acabou: vira **Saldo inicial** e **Saldo no fim** (saldo do último dia do mês), sem previsto. Mês futuro usa o mesmo esqueleto com valores **previstos** (`PainelPrevisao`): topo com **Saldo inicial** (= previsto do mês anterior; no mês seguinte, o saldo de hoje menos a fatura em aberto só se ela vence neste mês) e **Saldo previsto** (inicial + o que deve sobrar), os blocos Contas/Fatura/Receitas/Despesas, "Como chegamos nisso" (deve entrar − sai da conta − fatura) e "Onde o dinheiro deve ir" tocável. Sem renda cadastrada em algum mês do caminho, os saldos não são estimados e o topo mostra só o gasto previsto.
- Camadas: lib `lib/financas/saldos.ts` (`saldosDoMes`), `cartao-fatura.ts` (`faturaEmAbertoDaCasa` agora ignora cartão com fatura paga e aceita `pagas`), `ContasDoMes.tsx` monta, `PainelMes` → `CabecalhoAzul` (prop `colunas`). Testes: `saldos.test.ts`, `PainelMes.test.tsx`, `cartao-fatura.test.ts`.
- **Visão geral em lista (feat/contas-em-lista):** a `VisaoGeral` virou o card **Contas** (cada conta com círculo colorido e a inicial do banco, saldo, lápis para renomear e toque para o extrato; linha **Total**; sempre visível, sem "Ver por conta") e, abaixo, **4 blocos com ícone**: Contas (saldo; leva ao card), Cartões de crédito (fatura do mês; abre a aba Cartão), Receitas (entrou) e Despesas (saiu da conta). Visual claro; o Lev não tem logos de banco, por isso a inicial colorida (cor fixa por nome). `useAlternar` deixou de ser usado ali.
- Limpeza visual: sem o título "Visão geral", sem os textos "Ver por conta", "Paga neste mês ›" e "Ver extrato ›" (os blocos e linhas continuam tocáveis); no Cartão, sem "Cartões: 1", "% do limite", texto de origem da fatura, chip "Faltam/Sobram/Confere" e "Ver fatura e compras". A diferença com o app continua em "Conferir com o app do cartão".

### 3a. Cartão "pelo caixa" (a aba Mês usa sempre esta visão; Configurações só define fechamento e vencimento)

| Camada | Arquivos |
|---|---|
| Desenho | `PainelMes` (rótulo "Saiu da conta"; sem card de explicação), `VisaoGeral` ("Vence 07/12"), `FormFatura` (Configurações) |
| Ação / service | `salvarConfigCartaoAcao` → `personalizacao.ts` (`salvarConfigCartao`) → `personalizacao-repo.ts` (`listarConfigCartao`, gravação) |
| Lib | `lib/financas/fatura.ts` (`mesDoCaixa`, `configEfetiva`, `proximoVencimento`), `resumo-mes.ts` e `painel.ts` (parâmetro `caixa`), `validar.ts` (`validarDia`) |
| Banco | `config_cartao`; `transacoes_bancarias.fatura_mes_previsto` e `fatura_fechamento`; `contas_bancarias.fechamento_fatura`/`vencimento_fatura` |
| Pluggy | `creditCardMetadata.billForecastDate` ("AAAA-MM") e `billClosingDate` em `services/pluggy/mapeadores.ts` |
| Testes | `lib/financas/fatura.test.ts`, `services/personalizacao.test.ts`, `components/PainelMes.test.tsx`, `PainelSaude.test.tsx` |

Regra: pelo caixa, a compra no cartão conta no mês em que a fatura vence. Prioridade das datas: (1) mês de fatura informado pelo Pluggy na compra; (2) dias da conta do cartão informados pelo Pluggy; (3) o que a pessoa cadastrou na aba Saúde; (4) padrão: fecha no último dia do mês e vence no dia 7. Pagamento da fatura continua fora dos gastos nas duas visões. A previsão de meses futuros também usa o mês da fatura para as compras no cartão (seção 3b).

### 3c. Contas e lançamentos manuais (`/contas/lancamento`)
| Camada | Arquivos |
|---|---|
| Rota / loader | `app/contas/lancamento/page.tsx`, `components/ContasLancamento.tsx` |
| Desenho | `PainelLancamento`, `FormLancamento` (novo e editar), `ListaLancamentos` (editar em janela, apagar com confirmação), `FormContaManual` (criar/apagar conta), `NomeBanco` (lápis para renomear banco em `VisaoGeral`) |
| Hooks | `useFormLancamento` |
| Ações / service | `criarContaManualAcao`, `apagarContaManualAcao`, `criarLancamentoAcao`, `atualizarLancamentoAcao`, `apagarLancamentoAcao` → `services/manual.ts` (regras) → `services/manual-repo.ts` (banco) |
| Leitura | `financas-repo.ts` (`listarContas` calcula o saldo das manuais; `listarLancamentosManuais`) |
| Lib | `lib/financas/manual.ts` (`valorGravado` dá o sinal certo para conta e cartão; validações; `saldoManual`) |
| Banco | `contas_bancarias.manual` e `transacoes_bancarias.manual` (mesmas tabelas do banco, `conexao_id` e `pluggy_id` vazios); categoria por `regras_categoria` e observação por `notas_transacao`, como nas compras do banco |
| Regras | Só o que é manual pode ser editado ou apagado; conta manual só some se estiver sem lançamentos; a sincronização do Pluggy nunca toca nelas |
| Testes | `lib/financas/manual.test.ts`, `services/manual.test.ts`, `components/FormLancamento.test.tsx`, `ListaLancamentos.test.tsx`, `FormContaManual.test.tsx`, `NomeBanco.test.tsx`; `supabase/tests/rls_lancamentos_manuais.sql` |

### 3h. "Esse gasto é de outro mês" (feat/mes-do-gasto)
Saída da conta corrente que veio do banco (Pix, débito, boleto) pode ser levada para outro mês de **competência** (ex.: viagem de novembro paga em dezembro). O dinheiro continua saindo na data real.
- **Vale para:** gráficos, categorias (e a lista da categoria), orçamentos, previsão, projetos e veículos, porque todos usam `classificar(...).mes`. **Não vale para:** extrato, saldo do fim do dia (`saldos.ts`) e o card Caixa (`resumoCaixa`), que seguem a data real.
- **Não aparece em:** entrada, cartão (já tem o mês da fatura), lançamento manual, pagamento de fatura, dinheiro entre contas suas, escondido (reservado ou oculto), dividido e já ligado a conta a pagar (o servidor confere os três últimos).
- **Mês escolhido:** de 6 meses antes a 2 depois do mês real, sem o próprio mês real (`opcoesDeMesDoGasto`). Só o mês, não o dia. Tem "Voltar para o mês real".
- **Banco:** `ajustes_caixa` ganhou o tipo `mes_gasto` (migration `20261208110000_mes_do_gasto.sql`; troca duas restrições `check`, sem apagar dado). Lido em `listarAjustesCaixa` e preenchido em `TransacaoBruta.mesCompetencia`.
| Camada | Arquivos |
|---|---|
| Lib | `lib/financas/mes-do-gasto.ts` (`podeMoverMes`, `opcoesDeMesDoGasto`, `mesDoGastoValido`); `classificar.ts` (`mes: t.mesCompetencia ?? mesLocal(t.data)`); `extrato.ts` e `caixa.ts` (data real) |
| Serviço / repo | `services/caixa.ts` (`escolherMesGasto`, `desfazerMesGasto`), `services/caixa-repo.ts` (`gravarMesGasto`, `apagarMesGasto`, `bloqueioDoMesDoGasto`) |
| Ações | `escolherMesGastoAcao`, `desfazerMesGastoAcao` (`acoes-servidor.ts`; a primeira recusa compra oculta) |
| Tela | `components/MoverMesDoGasto.tsx`, ligado em `PainelExtrato` (`LinhaExtrato.moverMes` e `mesGasto`) |
| Testes | `lib/financas/mes-do-gasto.test.ts`, `services/caixa.test.ts`, `components/MoverMesDoGasto.test.tsx`, `components/PainelExtrato.test.tsx` |

### 3d. Dinheiro que não saiu da casa (Pix para a casa e saque), no extrato da conta

| Camada | Arquivos |
|---|---|
| Desenho | `MarcarInterna` (janela "Esse dinheiro continuou com você?"), ligado em `PainelExtrato` (botão "Não foi gasto?" / "Desfazer marca") |
| Hook | `useMarcarInterna` |
| Ações / service | `marcarSaqueAcao`, `marcarPessoaDaCasaAcao`, `desfazerInternaAcao` → `services/transferencias.ts` (regras) → `services/transferencias-repo.ts` (banco) |
| Leitura | `financas-repo.ts` (`listarTransferenciasInternas`; `listarTransacoes` troca a categoria das marcadas para "Same person transfer" e preenche `interna`) |
| Lib | `lib/financas/interna.ts` (`nomeDaPessoa`, `trechoDaPessoa`, `internaDe`), `extrato.ts` (`marcavel`, `interna`, `saida`, `pessoa`) |
| Banco | `transferencias_internas` (migration `20261128230551_transferencias_internas.sql`): `transacao_id` (marca individual, com `contrapartida_id` = entrada criada no Dinheiro) OU `trecho` (pessoa da casa) |
| Testes | `lib/financas/interna.test.ts`, `services/transferencias.test.ts`, `components/MarcarInterna.test.tsx`, `PainelExtrato.test.tsx`; `supabase/tests/rls_transferencias_internas.sql` |

Regras: o dado do banco nunca é alterado; a marca só muda como o Lev conta (vira "entre contas suas", fora de gasto e de renda). Só movimentações do banco, em conta corrente, podem ser marcadas. **Saque** = marca a saída e cria a entrada "Saque" na conta manual escolhida (mesma data e valor; é repetível sem duplicar; desfazer apaga a entrada). **Pessoa da casa** = guarda o nome normalizado que vem depois do "|" na descrição; vale para todos os Pix com esse nome (só em conta corrente do banco). Índices únicos parciais: gravar conferindo antes, sem `upsert`.

### 3b. Previsão de meses futuros (até 12 meses à frente, mesma rota `/contas?mes=AAAA-MM`)

| Camada | Arquivos |
|---|---|
| Loader | `ContasDoMes.tsx` (mês > hoje vira previsão), `ContasDoCartao.tsx` (mês futuro mostra só as parcelas) |
| Desenho | `PainelPrevisao`, `PainelCartaoPrevisto`, `ListaParcelas` |
| Lib | `lib/financas/previsao.ts` (`montarPrevisao`, que separa **o que sai da conta** (média do calendário) da **fatura** (parcelas + já comprado + média do cartão), `parcelasDoMes`, `mesesDaMedia`, `limiteFuturo`); `saldos-futuros.ts` (`saldoBaseDaPrevisao`, `saldosFuturos`); `previsao-categoria.ts` (`origemDaCategoria`: parcelas, compras já feitas e média de uma categoria); `periodo.ts` (`resolverMes` com `limite`) |
| Banco | `transacoes_bancarias` (parcelas), `renda_casa` |
| Testes | `lib/financas/previsao.test.ts`, `saldos-futuros.test.ts`, `previsao-categoria.test.ts`, `components/PainelPrevisao.test.tsx` (inclui `PainelCategoriaPrevista`) |

Cálculo: gasto previsto = compras do cartão **já feitas para aquela fatura** (ex.: compras de 01/12 são da fatura de janeiro) + parcelas lançadas (a mais recente de cada compra projeta as que faltam) + **o que falta** da média por categoria do que NÃO é parcela nos últimos 3 meses fechados (a média desconta o que já foi comprado, nunca fica negativa). Com as datas do cartão (`caixa`, parâmetro de `montarPrevisao`/`parcelasDoMes`/`mesesDaMedia`), o mês de cada compra no cartão é o da **fatura**, o mesmo critério das abas Mês e Cartão; sem `caixa`, vale o mês da compra e não há "compras já feitas". `ContasDoMes` e `ContasDoCartao` passam a configuração. O mês atual e o primeiro mês com dados (pode ser parcial) ficam fora da média. Sobra prevista = renda cadastrada (aba Saúde) − gasto previsto; sem renda, só o gasto. Compras parceladas novas só entram depois de feitas; compras grandes pontuais pesam na média.

## 4. Contas: aba "Cartão" (`/contas/cartao`)

Dois níveis, para caber vários cartões: a **lista** (`/contas/cartao?mes=AAAA-MM`, com troca de mês no topo azul) mostra um resumo por cartão **no mês do vencimento escolhido** (sem `?mes`, a fatura aberta do primeiro cartão; até 12 meses à frente). Mês que já fechou: o topo soma todas as faturas do mês e o cartão mostra a conferência dele, sem limite nem saldo do banco (são de agora). Mês futuro: cada cartão mostra só o já comprado para a fatura e as parcelas (`montarPrevisao` com as datas do cartão). O toque leva o mês escolhido para a tela do cartão (`?mes=`); tocar abre a **tela do cartão** (`/contas/cartao/[id]?mes=AAAA-MM`) com a fatura, as compras e a conferência (as faturas anteriores abrem pelo atalho Faturas).

| Camada | Arquivos |
|---|---|
| Rotas / loaders | `app/contas/cartao/page.tsx` + `components/ContasCartoes.tsx` (lista); `app/contas/cartao/[id]/page.tsx` + `components/ContasDoCartao.tsx` (um cartão; `id` inexistente = 404) |
| Desenho | `PainelCartoes` (lista; total das faturas ainda não pagas no topo), `ResumoCartao` (limite, barra, fecha/vence, fatura, chips), `PainelCartao` (um cartão: compras por dia, parcelas, maiores compras; hambúrguer abre `MenuCategorias`) |
| Hook | `useEditorCategoria` (via `EditorCategoria`) |
| Lib | `lib/financas/cartao.ts` (`detectarParcela`, `montarPainelCartao`), `lib/financas/cartao-fatura.ts` (`transacoesDoCartao`, `pagamentosDoCartao`, `faturaDoCartao`, `limiteDoCartao`), `lib/financas/fatura-exata.ts` (`conferirFatura`) |
| Banco | `transacoes_bancarias` (campos de parcela), `faturas_cartao`, `faturas_mes`, `compras_fatura`, `config_cartao_conta`, `faturas_pagas` |
| Testes | `lib/financas/cartao-investimentos.test.ts`, `cartao-fatura.test.ts`, `fatura-exata.test.ts`, `components/PainelCartao.test.tsx`, `PainelCartoes.test.tsx`, `CardCartao.test.tsx` |

**Datas por cartão:** cada cartão tem o seu fechamento e vencimento (Configurações mostra um formulário por cartão; tabela `config_cartao_conta`). Ordem de prioridade: o que o Pluggy informar, as datas do cartão, as da casa (`config_cartao`), o padrão. A compra no cartão com datas próprias ganha o mês da fatura em `listarTransacoes` (`faturaMes`), então a aba Mês e a previsão já contam certo. Cada cartão tem a sua "fatura aberta" (próximo vencimento dele).

**Pagamento de fatura:** com mais de um cartão, a pergunta "Conta paga em outubro ou novembro?" ganha "De qual cartão?" (`ajustes_caixa.conta_id`, `escolherMesFaturaAcao({ cartaoId })`). A fatura de um cartão só fica **Paga** quando o pagamento é dele; com um cartão só, vale o pagamento sem cartão informado.

### 4d. Tela do cartão no estilo do app de referência (feat/layout-cartao)

- **Topo azul:** só o título "Detalhes do cartão", o voltar, a troca de mês e a Configurações. O número grande saiu; a fatura aparece no card (`CabecalhoAzul` sem `valor`). Sem a fatura do mês (caso de reserva), o topo volta a mostrar o valor.
- **Card do cartão** (`ResumoCartao`, igual na lista e na tela do cartão): ícone + nome; **Limite / Limite usado / Disponível** com barra e % do limite; Fecha em / Vence em; valor da fatura; chips de status e de diferença. Mantém o tema claro e a Geist.
- **Atalhos** (`AcoesCartao`, só na tela do cartão): **Compras** (rola até as compras do mês, `#compras`), **Conferir** (abre "Conferir com o app do cartão", `#conferir`) e **Faturas** (botão que abre uma folha de baixo com as faturas dos últimos seis meses, a mais recente primeiro, com valor e status; escolher uma abre direto a conferência daquele mês, `?cartao=&mes=`). **Conferir** continua abrindo a conferência do mês que está na tela. A faixa horizontal de faturas saiu da tela do cartão (o componente `FaixaFaturas` segue na conferência). A folha usa o componente genérico `Folha`, também base do `FolhaMenu`.
- **Registrar pagamento** (`RegistrarPagamento`, ao lado do chip de status): abre um dia (padrão hoje) e marca a fatura como **Paga** para pagamento feito fora da conta conectada. **Não lança saída na conta**; só guarda o dia, e dá para **Desfazer**. Fatura já paga pela conta conectada não mostra o botão. Regra: `faturaDoCartao({ pagaManual })` (paga = pagamento do banco **ou** marca manual).
- **Banco:** tabela `faturas_pagas` (cartão + mês do vencimento + dia; única por cartão e mês; RLS só leitura para a casa), migration `20261129180000_faturas_pagas.sql`. `listarFaturasPagas` devolve vazio se a tabela ainda não existir. Gravação: `marcarFaturaPaga` / `desmarcarFaturaPaga` (`services/fatura-exata.ts`), ações `marcarFaturaPagaAcao` / `desmarcarFaturaPagaAcao`.
- Testes: `RegistrarPagamento.test.tsx`, `PainelCartao.test.tsx` (atalhos), `cartao-fatura.test.ts` (paga à mão), `services/fatura-exata.test.ts`.

### 4e. Confirmar a fatura que fechou (feat/confirmar-fatura-fechada)

Quando a fatura aberta **fecha** (hoje ≥ fechamento) e o total do app ainda não foi informado, o Lev pede a confirmação em vez de trocar o número em silêncio (depois do fechamento o saldo do banco deixa de valer e a soma do Lev pode estar incompleta: compra de 30/10 no mês errado, valor provisório, compra ainda não sincronizada).

| Camada | Arquivos |
|---|---|
| Regra pura | `lib/financas/confirmar-fatura.ts`: `faturasParaConfirmar` (quando há pendência), `itensDaConfirmacao` (compras de 3 dias antes a 3 dias depois do fechamento), `marcadasIniciais`, `resumirConfirmacao` (soma e diferença ao vivo), `trocasDaConfirmacao` (só o que mudou) |
| Service / ação | `services/fatura-exata.ts` (`confirmarFatura`), `confirmarFaturaAcao` em `app/contas/acoes.ts` |
| Hook | `hooks/useConfirmarFatura.ts` (tiques, total, dia do fechamento) |
| Desenho | `ConfirmarFatura` (card no topo da tela do cartão), aviso em `PainelCartoes` (`confirmar`), ponto na aba Cartão (`BarraAbas` prop `marcas`, alimentada por `BarraAbasContas`, que usa `faturasParaConfirmar`) |
| Banco | **sem migration**: grava em `compras_fatura` (troca de fatura por compra) e `faturas_mes` (total do app + dia do fechamento) |
| Testes | `confirmar-fatura.test.ts`, `services/fatura-exata.test.ts`, `ConfirmarFatura.test.tsx`, `PainelCartao.test.tsx`, `PainelCartoes.test.tsx`, `BarraAbas.test.tsx` |

Regras:
- **Pendência** = fatura aberta já fechada, sem linha em `faturas_mes` para o mês e sem marca de paga à mão, com o cartão em uso (saldo > 0). Só a fatura aberta mais recente conta; passado o vencimento a cobrança acaba. Quando o banco registra o pagamento, o card some na tela do cartão (status Paga); a marca da aba só considera o pagamento à mão e o vencimento (não lê compras, para ser barata).
- **Tiques:** vêm marcadas as compras que o Lev já conta na fatura; **desmarcada = vai para a próxima fatura** (a compra do dia do fechamento já nasce na próxima). Nada grava ao tocar; só **Confirmar**.
- **Grava só o que mudou.** Se o destino é o que a regra do fechamento já daria e havia escolha antiga, a escolha é apagada (volta ao padrão). A gravação confere tudo antes, grava as trocas e **por último** o total (se falhar no meio, a fatura continua pendente e repetir é seguro). Máximo de 40 trocas por envio; cada compra só pode ir para a fatura atual ou a seguinte.
- **O total do app manda.** Se, mesmo com os tiques certos, a soma não chega ao total (valor provisório, compra não sincronizada), a tela mostra "Faltam/Sobram R$ X"; o destaque de compra provisória não existe ainda (o banco não guarda a moeda por lançamento).
- O dia do fechamento digitado fica em `faturas_mes.fechamento` e passa a valer para aquele mês (`comFechamentos`), então o Lev sabe onde a próxima fatura começa.

### 4f. Fatura aberta separada da fechada (feat/fatura-aberta-separada)

O banco mostra duas linhas que o Lev misturava: a **fatura fechada** (ex.: R$ 3.402,86) e o **limite usado** (ex.: R$ 3.472,86, que soma a fechada e o que já foi comprado para a próxima). Agora o card do cartão (lista e tela do cartão, mesmo `ResumoCartao`) mostra as três: fatura fechada, **Fatura de <mês seguinte> (aberta)** e **Limite usado** (antes rotulado "Em aberto", que confundia).

- **Regra** (`proximaFatura` em `lib/financas/cartao-fatura.ts`): aberta = limite usado − fatura fechada. Só aparece com a fatura **fechada** e o **total do app confirmado** (origem `app`); sem ele a soma do Lev carregaria a diferença (valor provisório etc.) e a conta sairia errada. Fatura aberta, paga, sem limite ou sem sobra: não mostra.
- Vem do saldo do banco (ao vivo), sem lista de compras: os lançamentos chegam com atraso na sincronização. Sem migration.
- Testes: `cartao-fatura.test.ts`, `CardCartao.test.tsx`, `PainelCartoes.test.tsx`.

### 4g. Hora nos lançamentos (feat/hora-nos-lancamentos)

O Pluggy manda data **e hora** de cada lançamento (o Lev já guardava; nenhum vem com hora zerada). As telas mostravam só o dia; agora mostram também `HH:MM` (fuso de Brasília) para distinguir compras iguais (ex.: Viacampo R$ 18,80 às 16:06 e às 17:23) e ver quando cada uma caiu em relação ao fechamento.

- `horaLocal` e `horaDoLancamento` em `lib/financas/classificar.ts`; lançamento **manual** não tem hora (a data é só o dia) e fica sem.
- Onde aparece: card "Confirme a fatura", conferência de compras da fatura, compras do cartão, extrato da conta e a lista de "lançamentos merecem uma olhada". O aviso de **possível lançamento repetido** passa a trazer as horas ("2 lançamentos iguais no mesmo dia (às 16:06, 17:23)"); a regra que decide o que é repetido **não mudou** (mesma conta, texto, valor e dia).
- Na ordem do card de confirmação, no mesmo dia a compra mais tarde vem primeiro.
- Testes: `classificar-hora.test.ts`, `cartao-hora.test.ts`, `conferencia.test.ts`, `extrato.test.ts`, `confirmar-fatura.test.ts`, `ConfirmarFatura.test.tsx`, `CardConferencia.test.tsx`.

### 4h. Compra em dólar (feat/compra-em-dolar)
- O Pluggy manda compra internacional (ex.: Vercel US$ 20,00) com `amount` na moeda original; enquanto está PENDING o valor em reais (`amountInAccountCurrency`) pode vir vazio. Antes disso o Lev lia US$ 20,00 como R$ 20,00.
- `transacoes_bancarias.moeda` (migration `20261130225500`): vale a moeda estrangeira (ex.: `USD`) só enquanto o valor gravado ainda está nela; quando o banco informa o convertido (ou é compra em reais) fica `BRL`. A sincronização diária (re-lê 15 dias) corrige sozinha.
- `services/cotacao.ts`: cotação de venda do dólar pelo PTAX (Banco Central, API Olinda, sem chave). Dia sem cotação volta até 5 dias (fim de semana/feriado). Erro de rede lança e não é guardado; `services/cotacao-cache.ts` guarda por dias com `use cache`.
- `services/cotacoes.ts` (`comEstimativas`) roda no fim de `listarTransacoes`: compra com `moeda` estrangeira vira valor estimado = original x PTAX do dia da compra, marcada em `estimativa`. Sem cotação (ou falha de rede): valor 0, fora das somas, tela mostra "sem cotação". Só USD tem cotação por enquanto.
- Telas: "≈" no valor estimado e o original em dólar (card de confirmar fatura, lista da conferência, lista de compras do cartão e extrato; nas duas listas aparece "US$ 20,00, valor estimado"). Com o total do app digitado e uma única compra estimada, o card mostra a cotação que a fatura revela ("US$ 20,00 = R$ 119,49 (cotação 5,97, pela fatura)"). O total digitado do app continua valendo sobre a soma do Lev.
- Testes: `services/cotacao.test.ts`, `cotacoes.test.ts`, `lib/financas/moeda.test.ts`, mapeador, confirmar-fatura e `ConfirmarFatura`. Cotações dos testes são inventadas; a chamada real ao PTAX só pôde ser conferida no preview.

### 4i. Compras do cartão por dia recolhível (feat/cartao-dias-recolhiveis)
- Na aba Cartão, o card "Compras da fatura/do mês" agora tem um bloco por dia (`<details>`, sem JavaScript): o título mostra o dia, "N compras" e o total do dia e abre/fecha ao tocar. Começa aberto só o dia mais recente; com filtro de categoria todos abrem (a lista é curta). Estado de abrir/fechar não é guardado ao recarregar.
- Testes: `PainelCartao.test.tsx` ("dias recolhíveis").

### 4j. Conferir com o app em card próprio (feat/conferir-card-proprio)
- "Conferir com o app do cartão" saiu de dentro do card do cartão e virou um card só dele, retrátil (`ConferirComApp`, um `<details id="conferir">`). Fechado, mostra na própria linha o resumo: "Confere", "Faltam R$ X", "Sobram R$ X" ou "Sem o total do app". Abre sozinho quando falta ou sobra; o atalho "Conferir" (`AcoesCartao`) continua abrindo pelo id.
- `CardCartao` ficou só com limite, datas e fatura (perdeu a prop `digitada`). Testes: `ConferirComApp.test.tsx`, `CardCartao.test.tsx`, `PainelCartao.test.tsx`.

### 4k. Conferir fatura com o app em Configurações (feat/conferir-em-configuracoes)
- A conferência saiu da aba Cartão e ganhou tela própria: `/contas/configuracoes/conferir-fatura` (item "Conferir fatura com o app" em Configurações > Dados e no menu ☰). Substitui o card da 4j, que agora só existe nessa tela (`ConferirComApp` com `aberto`).
- Um cartão só: abre direto na fatura aberta; vários: `PainelEscolherCartao` pergunta qual (`?cartao=`). A faixa de faturas troca o mês (`?mes=`, nunca além da aberta) e mantém o cartão (`FaixaFaturas` ganhou `consulta`). Link "Ver as compras do cartão" volta para a aba Cartão no mesmo mês.
- Na aba Cartão, o atalho "Conferir" (`AcoesCartao`, agora com `contaId` e `mes`) leva a essa tela já na fatura que está sendo vista. O card "Confirme a fatura" (aviso de fechamento) continua na aba.
- `lib/financas/cartao-contexto.ts` (`contextoDoCartao`): datas, fatura aberta e mês, iguais para a tela do cartão e a da conferência. Testes: `cartao-contexto.test.ts`, `PainelConferirFatura.test.tsx`, `PainelConfiguracoes.test.tsx`, `PainelCartao.test.tsx`.

### 4l. Tela do cartão mais enxuta (feat/cartao-topo-compacto)
- `CabecalhoAzul` ganhou `compacto`: sem o título grande (fica só para leitor de tela), menos espaço embaixo e entre o topo e o mês. A tela do cartão o usa quando mostra uma fatura ("Detalhes do cartão").
- Os atalhos Compras, Conferir e Faturas (`AcoesCartao`) ficam **antes do card**, três blocos brancos compactos numa linha só (as fichas dentro do topo azul foram testadas e descartadas: quebravam em duas linhas com letra grande).
- `ResumoCartao` mais denso: ícone e nome menores; "Fecha em" e "Vence em" na mesma linha; "Fatura de <mês>" com o valor à direita; abaixo, o status à esquerda e o "Registrar pagamento" (botão menor) à direita. Vale para a tela do cartão e para a lista de cartões.
- Testes: `CabecalhoAzul.test.tsx` (compacto), `PainelCartao.test.tsx`.

### 4c. Fatura exata e cartão (card do cartão e faixa de faturas na aba Cartão)

Topo azul: total da fatura do mês e seletor de mês. Abaixo: `CardCartao`, "Já comprometido" e as compras.

O mês da aba é o do **vencimento** (a fatura que vence em dezembro é "Fatura de dezembro"). O Célio digita o total que o app do cartão mostra (`FormTotalFatura`, com datas opcionais e o valor do Pluggy só como sugestão que ele toca para usar). O Lev soma as compras que leu e mostra a diferença: **Confere**, **Faltam R$ X** ou **Sobram R$ X**. Em "Conferir compras" (`ConferenciaCompras`) cada compra pode ser mandada para a fatura vizinha, e compras perto do fechamento de outras faturas podem ser trazidas (destaque "Fecha a diferença" quando o valor zera a diferença). "Voltar ao padrão" desfaz a escolha. Status: Aberta, Fechada ou Paga (paga = há pagamento de fatura daquele mês).

**Regra do fechamento (fix/fatura-fechamento):** o fechamento muda de mês para mês, então `mesDoCaixa` usa o fechamento de cada fatura (`fechamentoDaFatura`: o digitado em "Conferir com o app do cartão" para aquele mês, senão o dia configurado; `comFechamentos` junta os digitados à configuração). **A compra feita NO dia do fechamento vai para a próxima fatura** (como o Nubank; caso real: fatura de dezembro fechou 30/11, a de novembro 30/10, e as compras de 30 e 31/10 são de dezembro). A fatura fica "Fechada" a partir do dia do fechamento. Número da fatura (`valorDaFatura`): total digitado do app > saldo do banco (só fatura aberta) > soma do Lev; o chip mostra quanto falta no Lev. Para o Nubank do Célio, configurar fechamento **30** e vencimento 7 (decisão de 29/11: dia 30 fixo; fevereiro fecha no último dia); nos meses em que o app disser outro dia, digitar o fechamento da fatura. **Depois do fechamento o saldo do banco é ignorado** (ele já mistura compras da próxima fatura): vale o total digitado, senão a soma do Lev (`valorDaFatura` só usa o banco com a fatura "aberta"; `faturaEmAbertoDaCasa` aplica a mesma regra à fatura em aberto da aba Mês). Testes: `fatura-nubank-real.test.ts`, `fatura-bordas.test.ts` (cada compra em uma única fatura, dias de borda, fuso), `cartao-fatura.test.ts`.

| Camada | Arquivos |
|---|---|
| Desenho | `CardCartao` (limite, barra de uso, fecha/vence, fatura do mês, chips de status e diferença; "Conferir com o app do cartão" recolhido), `FaixaFaturas` (últimas 4 faturas com valor e status, toque abre o mês), `FormTotalFatura`, `ConferenciaCompras` |
| Serviço | `services/fatura-exata.ts`, `services/fatura-exata-repo.ts`; ações `salvarFaturaMesAcao`, `apagarFaturaMesAcao`, `colocarCompraNaFaturaAcao`, `voltarCompraAoPadraoAcao` |
| Regras | O total digitado manda; a escolha de fatura de cada compra vive em `compras_fatura` e vale em todo o app (`faturaMes`) |

## 4b. Contas: gastos de uma categoria (`/contas/categoria?grupo=NOME&mes=AAAA-MM`)

Abre ao tocar numa categoria do card "Onde o dinheiro foi" da aba Mês.

| Camada | Arquivos |
|---|---|
| Rota / loader | `app/contas/categoria/page.tsx`, `components/ContasCategoria.tsx` (sem `grupo` no endereço volta para `/contas?mes=`) |
| Desenho | `PainelCategoria` (compras do maior para o menor, com dia, conta/cartão, parcela e estorno); reaproveita `EditorCategoria` em cada compra |
| Lib | `lib/financas/gastos-categoria.ts` (`gastosDaCategoria`): mesmo critério de `resumoDoMes` (cartão pelo mês da fatura, mesmas naturezas e regras), então a soma da lista **sempre bate** com o total do card |
| Testes | `lib/financas/gastos-categoria.test.ts` (inclui a conferência soma da lista = total do card), `components/PainelCategoria.test.tsx` |

Em mês futuro a mesma rota mostra `PainelCategoriaPrevista`: de onde vem o previsto (parcelas que chegam, compras já feitas no cartão e média, separada em conta e fatura), via `origemDaCategoria`.

**Gráfico do saldo no topo** (aba Mês, só com contas conectadas): entre o seletor do mês e os saldos, `GraficoSaldo` desenha o saldo das contas. Linha cheia = o que já aconteceu, como **curva suave** que passa por **cada movimentação** da conta (o saldo logo depois dela é o de hoje menos o que se movimentou depois, mesmo critério do extrato); detalhes na seção 20. Tracejada = mês futuro, do saldo inicial ao previsto. O desenho: preenchimento que esmaece para baixo (degradê) e halo na bolinha de agora. Lib: `lib/financas/serie-saldo.ts` (`serieDoMes`, `serieSemana`, `serieFutura`), `curva.ts`; testes `serie-saldo.test.ts` (inclui conferir com `saldosDoMes`), `curva.test.ts` e `GraficoSaldo.test.tsx`.

**Menu ☰ no topo azul (feat/menu-no-topo):** a engrenagem saiu do `CabecalhoAzul`. A primeira linha é: sem `voltar`, o logo Lev à esquerda (leva ao Início) e o ☰ à direita; com `voltar`, o "‹ Voltar" à esquerda e, à direita, o logo e o ☰. O ☰ (`MenuTopo`, cliente, sem props) abre uma folha que sobe de baixo, no mesmo jeito do menu de categorias do cartão: Início e Lançar à mão; **Ajustes** (Configurações, Categorias, Nomes dos bancos, Cartão); **Dados** (Adicionar outro banco, Importar extratos, que leva a `/contas/importar`). Fecha com Fechar, Esc, toque no fundo ou ao escolher uma linha. A lista vive em `lib/menu-topo.ts` (só dados; item sem `href` aparece apagado com a `nota`). Os atalhos com `#` abrem a parte certa das Configurações pelos ids `cartao`, `nomes-dos-bancos` e `adicionar-banco` em `PainelConfiguracoes` (um teste confere que os ids existem). O `CabecalhoAzul` é compartilhado, então o menu aparece também em Projetos, Saúde e Investimentos, como a engrenagem aparecia. Testes: `menu-topo.test.ts`, `MenuTopo.test.tsx`, `CabecalhoAzul.test.tsx`, `PainelConfiguracoes.test.tsx`.

**Seletor de mês (topo azul de todas as telas de Contas):** setas de 44 px nos lados e o nome do mês no centro (grade `1fr auto 1fr`); em qualquer mês diferente do atual (passado ou futuro) aparece o atalho **Hoje** ao lado da seta da direita, que volta ao mês atual mantendo o resto da consulta (`CabecalhoAzul`, teste `CabecalhoAzul.test.tsx`).

**Mês só com contas (feat/mes-sem-alternar-investimentos):** o botão **Só contas / Com investimentos** saiu do Mês (`EscolhaInvestimentos` e `useInvestimentosNoSaldo` removidos). O `CabecalhoSaldos` agora recebe `saldos` e `serie` direto e mostra só as contas; `ContasDoMes` não lê mais `listarHistoricoInvestimentos` (continua usado em `ContasInvestimentos`). Topo compacto: `CabecalhoAzul` com `compacto` (título só para leitor de tela, menos espaço acima e abaixo do mês, colunas e gráfico mais próximos) e `GraficoSaldo` mais baixo (`A = 64`). `lib/financas/saldo-com-investimentos.ts` (+ teste) foi mantido, mas **sem uso** por enquanto. Testes: `CabecalhoSaldos.test.tsx`, `GraficoSaldo.test.tsx`.

## 4a. Contas: extrato da conta (`/contas/extrato?conta=ID&mes=AAAA-MM`)

Abre ao tocar numa conta na lista de saldos da aba Mês ("Ver extrato ›").

| Camada | Arquivos |
|---|---|
| Rota / loader | `app/contas/extrato/page.tsx`, `components/ContasExtrato.tsx` (conta inexistente volta para `/contas`) |
| Desenho | `PainelExtrato` (dias do mais novo ao mais antigo, saldo do dia, entrou/saiu no mês); reaproveita `EditorCategoria` nos gastos |
| Lib | `lib/financas/extrato.ts` (`montarExtrato`): saldo do fim do dia = saldo atual − movimentações dos dias seguintes (**calculado**, o banco só informa o saldo de hoje) |
| Services | `financas-repo.ts` (`listarTransacoes(db, desde, contaId?)`, `ContaCorrente.id`) |
| Testes | `lib/financas/extrato.test.ts`, `components/PainelExtrato.test.tsx` |

Só gasto e estorno têm categoria editável. Pagamento de fatura, transferência entre contas e investimento aparecem com o aviso "não conta como gasto".

## 4b. Configurações (`/contas/configuracoes`) e Categorias (`/contas/categorias`)

Configurações é uma **lista** (Ajustes: Cartão, Nomes dos bancos, Categorias; Dados: Adicionar outro banco, Importar extratos) e cada item abre a sua tela, com "‹ Configurações" para voltar. Lista e caminhos vêm de `lib/configuracoes.ts` (`SECOES_CONFIG`, `ROTAS_CONFIG`), que o menu ☰ também usa. Os antigos atalhos `#cartao`, `#nomes-dos-bancos` e `#adicionar-banco` deixaram de existir (a lista abre no lugar).

| Camada | Arquivos |
|---|---|
| Rotas / loaders | `/contas/configuracoes` (só a lista, sem ler dado); `/contas/configuracoes/cartao` + `ContasConfigCartao`; `/contas/configuracoes/nomes-dos-bancos` + `ContasNomesBancos`; `/contas/configuracoes/adicionar-banco` + `ContasAdicionarBanco` (`maxDuration = 300`: a primeira leitura de um banco novo roda depois de conectar); `app/contas/categorias/page.tsx` + `ContasCategorias`; importar em `/contas/importar` |
| Desenho | `PainelConfiguracoes` (lista), `PainelConfigCartao`, `PainelNomesBancos`, `PainelAdicionarBanco`, `FormFatura` (fechamento, vencimento, **contar o cartão no mês da compra ou do pagamento**), `PainelCategorias`, `GerenciarCategorias` (`FormNovaCategoria`, `LinhaCategoria`), `camposForm` |
| Hooks | `useEnvioSaude`, `useModoLinha` (ver / renomear / apagar) |
| Ações | `salvarConfigCartaoAcao`, `criarCategoriaAcao`, `renomearCategoriaAcao`, `apagarCategoriaAcao` |
| Services | `personalizacao.ts` (`criarCategoria`, `renomearCategoria`, `apagarCategoria`), `personalizacao-repo.ts` (`carregarCategorias`, `listarCategoriasUsuario`, `listarConfigCartao`) |
| Lib | `fatura.ts` (`ContarFatura`, `ConfigCartao`), `categorias.ts` (`categoriasProprias`, `gruposDisponiveis(regras, extras)`), `categorias-uso.ts` |
| Banco | `config_cartao.contar_fatura`, `categorias_usuario` (migration `20261128191201_categorias_usuario_e_contar_fatura.sql`), `apelidos_banco` (migration `20261128192114_apelidos_banco.sql`) |
| Testes | `FormFatura.test.tsx`, `PainelConfiguracoes.test.tsx`, `PainelConfigCartao.test.tsx`, `PainelNomesBancos.test.tsx`, `PainelAdicionarBanco.test.tsx`, `GerenciarCategorias.test.tsx`, `categorias-uso.test.ts`, `services/personalizacao.test.ts` |

**Nomes dos bancos** (Configurações): cada conta e cartão conectado pode ganhar um nome curto (`FormApelidosBanco`, `salvarApelidoBancoAcao` → `personalizacao.ts` `salvarApelidoBanco`). A chave é o nome que o banco informa (`contas_bancarias.nome`); `financas-repo.ts` (`listarApelidos`) aplica o apelido em `listarContas` e `listarCartoes`, então vale em todas as telas (`nomeOriginal` guarda o nome do banco). Apelido vazio volta ao original.

Logo: `public/logo.png` (fundo transparente), componente `Logo`; no topo azul aparece num círculo branco, que leva ao Início.

Regras: só categorias **criadas pela pessoa** podem ser renomeadas ou apagadas (as do Lev são fixas). Nomes únicos sem diferenciar acento ou maiúscula. Renomear e apagar são vários passos no banco (não atômicos), feitos de modo que repetir não estraga. Apagar devolve as compras à categoria automática e remove o teto.

A coluna `config_cartao.contar_fatura` deixou de decidir a visão da aba Mês: o cartão conta sempre pelo vencimento.

## 5. Contas: aba "Investimentos" (`/contas/investimentos`)

| Camada | Arquivos |
|---|---|
| Rota / loader | `app/contas/investimentos/page.tsx` + `components/ContasInvestimentos.tsx` (visão geral); `app/contas/investimentos/[instituicao]/page.tsx` + `components/ContasInstituicaoInvestimentos.tsx` (uma instituição; endereço inexistente = 404). Ver seção 12a |
| Desenho | `PainelInvestimentos` (visão geral: trio + rosca por instituição), `PainelInstituicao` (trio, rosca por tipo, tipos recolhíveis com os ativos), `RoscaProporcoes`, `NotaAplicado`, `CategoriaDaAplicacao` (dar ou tirar categoria) |
| Hooks | `useCategoriaInvestimento` |
| Services | `financas-repo.ts` (`listarInvestimentos` já com emissor e categoria, `listarCategoriasInvestimento`, `listarHistoricoInvestimentos`), `categoria-investimento.ts` + `-repo.ts`; ações em `app/contas/acoes.ts` |
| Lib | `lib/financas/investimentos.ts` (`rotuloTipo`, `nomeCurto`, `instituicaoDe`, `faixaDeValor`, `agruparInvestimentos`, `montarPainelInvestimentos`, `arvoreInvestimentos`, `evolucaoInvestimentos`), `lib/financas/investimentos-telas.ts` (`slugInstituicao`, `fatiasDaRosca`, `ehOutros`, `dadosDaInstituicao`) |
| Banco | `investimentos`, `historico_investimentos`, `categoria_investimento` (migration `20261129200000`, uma categoria por aplicação) |
| Testes | `cartao-investimentos.test.ts`, `investimentos-telas.test.ts`, `components/PainelInvestimentos.test.tsx`, `PainelInstituicao.test.tsx`, `RoscaProporcoes.test.tsx`, `services/categoria-investimento.test.ts` |

Obs.: a evolução só desenha com 2 ou mais fotos diárias; o lucro ignora aplicações sem `valor_aplicado`.

### 5a. Total consolidado e "Agrupar por" (feat/investimentos-por-categoria)
- "Investido" (saldo de todas) e "Aplicado" (só de quem informa valor aplicado) diferem porque fundos e ações não informam. O Lev mostra separado, sem digitar: total (N), com valor aplicado (n: saldo, aplicado, lucro) e sem valor aplicado (m: saldo).
- Agrupar por: Tipo, Instituição (emissor; se faltar, Nubank pelo nome, Tesouro Nacional pelo subtipo, senão "Não informada"), Minhas categorias (nomes da pessoa; "Maiúscula/acento/espaço" contam como a mesma) e Valor (acima de R$ 1.000, R$ 100 a R$ 1.000, abaixo de R$ 100). Cada grupo mostra %, total, aplicado e lucro só das aplicações com valor.
- Categoria é dada por aplicação, com opção de dar a mesma às outras do mesmo tipo sem categoria. Se a migration não estiver aplicada, o app lê como "sem categoria" e a gravação falha com mensagem amigável.

## 6. Contas: aba "Saúde" (`/contas/saude`)

| Camada | Arquivos |
|---|---|
| Rota / loader | `app/contas/saude/page.tsx`, `components/ContasSaude.tsx` |
| Desenho | `PainelSaude`, `ConfiguracaoSaude`, `FormulariosSaude` (só a renda; os tetos foram para Orçamentos, seção 17) |
| Hook | `useEnvioSaude` |
| Ações | `app/contas/acoes.ts`: `salvarRendaAcao` (tetos: `salvarOrcamentosAcao`, seção 17) |
| Services | `personalizacao.ts` (regras), `personalizacao-repo.ts` (`listarRenda`, `listarOrcamentos`, gravações) |
| Lib | `lib/financas/saude.ts` (`avaliarSaude`, `mediaGastoMensal`, `diasNoMes`), `validar.ts` (`validarValor`, `validarMesInicio`, `rendaDoMes`) |
| Banco | `renda_casa`, `orcamentos_categoria`, `orcamentos_subcategoria` |
| Testes | `services/personalizacao.test.ts`, `lib/financas/estabelecimento-saude.test.ts`, `components/PainelSaude.test.tsx` |

Análises: quanto da renda já foi gasto, orçamento por categoria, reserva de emergência, peso do cartão na renda.

**Ordem e hierarquia (04/12, feat/saude-reorganizada; decisões do Célio):** a aba foi reorganizada para ter um primeiro olhar claro. De cima para baixo: (1) topo no padrão do trio (Renda · Ainda dá para gastar · Gasto), sem mudança; (2) **Orçamento por categoria**, logo abaixo do topo: só os **5 com maior % usada** (categorias e subcategorias juntas, já ordenadas), com selo "N em alerta" (ou "Tudo certo") e destaque de cor/peso de fonte para os que estão perto ou acima do teto; com mais de 5, o link "Ver todos os orçamentos (N)" leva a `/contas/orcamentos` (constante `LIMITE_ORCAMENTOS`). Sem alerta, o card mostra os 5 mesmo assim; sem teto definido, mantém o texto que aponta para o ⋮; (3) **Ritmo do mês** compacto: barra + uma linha com o percentual da renda e a projeção do fim do mês (os dois parágrafos que repetiam o trio saíram); (4) **Outras leituras**: um card só com **Reserva de emergência** (meses em destaque, uma frase com a faixa da meta de 3 a 6 meses e "Saiba mais" recolhível com a média usada e o aviso de que parte do investido pode não ter resgate imediato) e **Peso do cartão** (% da renda em destaque, fatura atual e parcelas futuras); (5) o aviso de rodapé (a Conferência saiu da aba, ver abaixo). Nenhuma regra de cálculo mudou (`avaliarSaude` é o mesmo), só o desenho em `PainelSaude`; sem migration. Testes novos em `PainelSaude.test.tsx` ("Saúde reorganizada"). Plano e histórico em `docs/passagem-saude.md`.

**Conferência (tela própria `/contas/conferencia`, 04/12, feat/conferencia-tela-propria):** saiu do fim da aba Saúde. A Saúde avisa de dois jeitos: um **ponto na aba Saúde** da barra inferior (`BarraAbasContas`, `marcaDaSaude`, igual ao da aba Cartão e Pagar) e o item **"Conferir lançamentos (N)"** no ⋮ da Saúde (sem o número quando não há nada; `acoesDaSaude(conferir)` em `PainelSaude`, que agora recebe `conferir: number` no lugar da lista). A tela (`PainelConferencia`, loader `ContasConferencia`, rota `app/contas/conferencia/page.tsx`) tem seta de voltar para a Saúde e o `CardConferencia`. `services/conferencia.ts` (`alertasDeConferencia(db)`) lê os lançamentos dos últimos 3 meses e aplica a regra pura; é usado pela tela e pela barra (a Saúde conta os alertas com as transações que já leu). **Custo a observar:** o ponto da Saúde lê os lançamentos dos últimos 3 meses em toda tela de Contas (a barra carrega depois da tela, num Suspense; se falhar, fica sem ponto). Se pesar, guardar a contagem em cache curto. Testes: `PainelConferencia.test.tsx`, `services/conferencia.test.ts`, `BarraAbasContas.test.tsx`, `BarraAbas.test.tsx`, `PainelSaude.test.tsx` ("Conferência fora da Saúde").

**Conferência (regras):** `lib/financas/conferencia.ts` (`conferirLancamentos(transacoes, hoje)`, função pura) e `CardConferencia`. Procura: lançamentos repetidos (mesma conta, texto, valor e dia), sinal incoerente com o tipo (saída positiva na conta, compra negativa no cartão), valor zerado, data futura e pagamento de fatura sem par (saída na conta sem "pagamento recebido" no cartão, e o contrário; folga de 3 dias; só cobra depois do primeiro dia de dados do outro lado). **Observação na compra = já conferido**: ela sai da lista (sem tabela nova). Hoje a lista reflete só os últimos 3 meses lidos. Testes: `conferencia.test.ts`, `CardConferencia.test.tsx`. O Célio e a esposa centralizam o gasto num cartão só.

**Lançamento à mão × lançamento do banco (12/12/2026, PRs #249–#253 + docs; decisões do Célio em `passagem-conciliacao-manual-banco.md`):** o gasto lançado à mão e o que o banco (Pluggy) traz depois eram contados em dobro. Agora o Levia acha o par e **sempre pergunta**; nada se junta sozinho.
- **Regra pura:** `lib/financas/pares-manual-banco.ts` (`parearManualBanco`, `candidatosParaNovo`, `conflitosDeConsolidacao`): mesmo valor em centavos (cartão com o sinal normalizado), mesma direção, **até 5 dias** (`JANELA_DIAS_PAREAMENTO`), a conta **não** é exigida (a mesma conta tem prioridade); fora: pagamento de fatura, dinheiro entre contas suas, oculto/reservado, divisão, estimativa; par recusado, banco já juntado e manual já ligado a conta a pagar. Mensagens em português: `lib/financas/conciliacao-erros.ts`.
- **Juntar ("É o mesmo"):** fica o lançamento do banco e ele **herda** o do manual (categoria por compra e observação do manual vencem; tags se somam; ajustes de caixa do mesmo tipo não se repetem; fatura, projeto e veículo passam); o manual é apagado. É a função `public.consolidar_lancamento_manual(p_casa, p_manual, p_banco, p_executar default false)` (`security definer`, só `service_role`), **tudo ou nada**, com **prévia** (`p_executar = false`) que a tela usa antes de confirmar. Bloqueia, sem gravar, com explicação: espaços diferentes (Meu × Família), divisão, oculto, transferência entre contas suas, conta a pagar ligada, veículo nos dois, projeto e veículo cruzados, projeto ou fatura diferentes, banco já juntado.
- **Tabelas novas** (leitura só para membro aal2; escrita só pelo servidor): `lancamentos_consolidados` (o banco que já absorveu um manual, para dois cafés de R$ 10 não casarem com o mesmo) e `pares_recusados` ("São dois", PK manual+banco). Migration `20261212200000_conciliacao_manual_banco.sql`, teste `supabase/tests/rls_conciliacao_manual_banco.sql`.
- **Onde aparece:** (1) **Conferência**: cartão "Parece duplicado" (`CardParesDuplicados`, hook `useParesDuplicados`), com [É o mesmo] → prévia → [Juntar os dois], e [São dois]; (2) **Início**: item "N lançamentos parecem repetidos" (`itensDeConciliacao`, fonte `conciliacao`), só adultos, **sem dia** (`semDia`): nunca urgente, só em "Próximos dias", fora da faixa e do widget do Android, sem botão nos ajustes da faixa; (3) **Lançar à mão**: ao tocar em Lançar, se o banco já trouxe algo parecido, pergunta "É esse: não lançar" (nada é criado; leva ao extrato) ou "Não, é outro: lançar" (`buscarParecidosAcao`; a busca nunca impede de lançar). Em "Tudo" vale: a casa vem do lançamento manual.
- **Camadas:** `services/conciliacao.ts` (prévia, juntar, recusar; valida ids, traduz erros, nunca vaza texto técnico), `services/conciliacao-repo.ts` (RPC com o cliente de serviço só depois de conferir, pelo login, que a pessoa enxerga os dois), `services/conciliacao-pares.ts` (leitura dos últimos 3 meses).
- **Fora do escopo / limites:** o caso de 14 dias (Pix lançado em 22/11 e trazido em 06/12) **não** é pego pela janela de 5 dias; segue à mão. Compra parcelada no cartão fica de fora. A troca de id de compra pendente do cartão pelo Pluggy é outro problema. O item do Início lê os últimos 3 meses a cada abertura (custo a observar, como o ponto da Saúde).
- **Testes:** `pares-manual-banco.test.ts`, `conciliacao-erros.test.ts` (confere que toda mensagem existe para cada erro da função), `services/conciliacao*.test.ts`, `CardParesDuplicados.test.tsx`, `PainelConferencia.test.tsx`, `FormLancamento.test.tsx`, `fontes.test.ts`, `atencao.test.ts`, `payload.test.ts`, `tests/migrations.test.ts`.


## 7. Contas: editar categoria (transversal às abas Mês e Cartão)

| Camada | Arquivos |
|---|---|
| Desenho | `components/EditorCategoria.tsx` (painel inferior em 2 passos); usado nas abas Mês e Cartão e no extrato |
| Hook | `hooks/useEditorCategoria.ts` (categoria + observação) |
| Ações | `corrigirCategoriaAcao`, `contarSemelhantesAcao`, `salvarNotaAcao` |
| Service | `personalizacao.ts` (`corrigirCategoria`, `contarSemelhantes`, `salvarNota`) |
| Lib | `lib/financas/estabelecimento.ts` (`sugerirTrecho`, `contarIguais`), `validar.ts` (`validarGrupo`, `validarTrecho`) |
| Banco | `regras_categoria` (por `trecho` OU `transacao_id`), `notas_transacao` (observação por compra, migration `20261128221347_notas_transacao.sql`) |
| Testes | `components/EditorCategoria.test.tsx`, `services/personalizacao.test.ts` |

**Observação:** a janela do editor (toque na categoria da compra) tem o campo "Observação (opcional)", até 200 letras; texto vazio apaga. Dá para salvar só a observação, sem mudar a categoria. A nota aparece em cinza abaixo da compra no Cartão, no extrato e em "Para revisar". `listarTransacoes` junta as notas (`listarNotas`) em `TransacaoBruta.nota`.

## 8. Sincronização com o banco (Pluggy)

| Camada | Arquivos |
|---|---|
| Rota (cron) | `app/api/cron/sincronizar/route.ts` + `vercel.json` (todo dia 09:00 UTC) |
| Services | `services/sincronizacao.ts` (orquestra), `services/pluggy/cliente.ts`, `pluggy/mapeadores.ts`, `pluggy/tipos.ts`, `services/banco-repo.ts` |
| Lib | `lib/pluggy-config.ts` (lê variáveis; só servidor), `lib/supabase/admin.ts` |
| Banco | `conexoes_bancarias`, `contas_bancarias`, `transacoes_bancarias`, `faturas_cartao`, `investimentos`, `historico_investimentos` |
| Testes | `app/api/cron/sincronizar/route.test.ts`, `services/sincronizacao.test.ts`, `services/pluggy/*.test.ts`, `lib/pluggy-config.test.ts` |
| Variáveis | `PLUGGY_CLIENT_ID`, `PLUGGY_CLIENT_SECRET`, `PLUGGY_ITEM_ID` (um banco) ou `PLUGGY_ITEM_IDS` (vários, separados por vírgula), `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` (todas só de servidor) |

**Vários bancos:** `sincronizarTodas` lê cada conexão em paralelo; uma que falha ou vence a autorização não derruba as outras (a resposta do cron traz só a posição e o resultado de cada uma). O apelido da conexão vem do nome do banco informado pelo Pluggy. Janela: 90 dias na primeira leitura, 15 dias nas seguintes. Só faz upsert, nunca apaga. Guarda uma foto diária dos investimentos.

**Compra em moeda estrangeira:** o Pluggy manda `amount` na moeda original (ex.: Vercel US$ 20,00 chega como 20,00) e, quando já converteu, `amountInAccountCurrency` em reais (ex.: 119,49). `valorEmReais` (em `pluggy/mapeadores.ts`) grava o valor em reais quando o Pluggy o informa para uma compra com moeda diferente de BRL (mantém o sinal); sem ele, fica o valor original. A sincronização relê 15 dias, então compras antigas se corrigem na próxima leitura. O Lev ainda **não guarda a moeda** (não há coluna em `transacoes_bancarias`): enquanto o Pluggy não mandar o valor em reais, um valor em dólar aparece como reais. Próximo passo planejado: coluna `moeda` (migration, só com "pode aplicar") para sinalizar o valor provisório.

### 8a. Adicionar banco e carga automática

| Camada | Arquivos |
|---|---|
| Tela | `PainelAdicionarBanco` (tela "Adicionar outro banco": botão para o dashboard do Pluggy (`PLUGGY_DASHBOARD_URL`, lido por `lerEnderecoDashboard`), `ListaConexoes`, `FormItemId`, `AtualizarAgora`) |
| Hooks | `useAtualizarAgora` (pede a leitura e recarrega a tela em 10, 30 e 60 s), `useRecarregarEnquanto` (a cada 15 s enquanto algum banco carrega) |
| Ação | `atualizarAgoraAcao` em `app/contas/acoes.ts` (`after()`; só quem é da casa com 2FA) |
| Services | `services/sincronizar-tudo.ts` (usado pelo cron diário e pelo botão), `services/sincronizacao.ts` (`aguardando_pluggy`), `services/financas-repo.ts` (`listarConexoes`) |
| Cron | `app/api/cron/sincronizar-pendentes/route.ts` + `vercel.json` (`*/10 * * * *`), `lib/auth/cron.ts` |
| Lib | `lib/pluggy-pendentes.ts` (`itensPendentes`), `lib/pluggy-config.ts` (`juntarItemIds`), `lib/financas/conexoes.ts` (estado de cada banco) |
| Item ID à mão | `components/FormItemId.tsx`, `hooks/useGuardarItemId.ts`, `hooks/useRemoverConexao.ts`, `services/item-manual.ts` (`guardarItemId`, `removerConexaoVazia`), ações `guardarItemIdAcao`, `removerConexaoAcao`, `BancoRepo.removerSeNuncaCarregou` |
| Banco | `conexoes_bancarias` (sem migration); `BancoRepo.listarConexoes` (`{itemId, lida}`) |
| Testes | `AtualizarAgora.test.tsx`, `ListaConexoes.test.tsx`, `lib/pluggy-pendentes.test.ts`, `lib/financas/conexoes.test.ts`, `lib/auth/cron.test.ts`, `services/sincronizacao.test.ts` |

**Atalho no ⋮ de Contas (07/12):** a linha "Atualizar saldos" (`LinhaAtualizarSaldos`, encaixe `atualizar` de `CabecalhoModulo`/`CabecalhoSaldos`, montada por `AtualizarSaldosNaBarra`) aparece no ⋮ das abas Mês, Cartão e Saúde, só para adulto e só com a conexão bancária ligada; chama a mesma `atualizarAgoraAcao`, que agora recusa filho e tablet. Regra pura em `lib/atualizar-saldos.ts`. Não há trava de tempo entre toques (decisão do Célio). **Pedido ao Pluggy (07/12):** o botão e o cron diário (`/api/cron/sincronizar`, `maxDuration` 120) passam `atualizarAntes`: cada conexão manda `PATCH /items/{id}` (`cliente.pedirAtualizacao`), espera até 8 x 3 s o Pluggy sair de UPDATING e só então lê. É melhor esforço: se o Pluggy recusar (ex.: plano da demo), só o status do erro vai para o log e a leitura segue com o que ele já tem. O cron de pendentes e o Item ID colado não pedem atualização.

Regras: ler de novo é seguro (só grava e atualiza). O Item ID colado é conferido no Pluggy (404 = "não encontrei") antes de guardar. Remover conexão: só se nunca leu, sem contas/investimentos e fora das variáveis da Vercel (`on delete cascade` apagaria tudo o que veio dela). O widget do Pluggy (Connect Token) foi removido: falhava sempre ao pedir o token.

## 9. Infraestrutura transversal

| Assunto | Arquivos |
|---|---|
| Clientes Supabase | `lib/supabase/client.ts`, `server.ts`, `admin.ts`, `proxy.ts` (renovação da sessão no `proxy.ts` da raiz) |
| Variáveis | `lib/env.ts`, `.env.example` |
| PWA | `app/manifest.ts`, `public/icons/` |
| Estilo | `app/globals.css` (tema Tailwind 4), `app/layout.tsx` (Geist) |
| Guardas de qualidade | `tests/padrao-visual.test.ts`, `tests/migrations.test.ts` |

## 10. Projetos (`/projetos`) — módulo 2 (entrega 1: projeto e orçamento previsto)

Plano completo e decisões em [`projetos.md`](projetos.md). Aparece na home como "Projetos e planejamento" (`lib/ferramentas.ts`, id `planejamento`).

| Camada | Arquivos |
|---|---|
| Rotas / loaders | `app/projetos/page.tsx` + `components/ProjetosLista.tsx` (lista); `app/projetos/[id]/page.tsx` + `components/ProjetoDetalhe.tsx` (um projeto; id inexistente = 404) |
| Desenho | `PainelProjetos` (lista e "Novo projeto"), `PainelProjeto` (orçamento previsto, previsto por mês, dados do projeto), `ItemOrcamento` (um item, **num cartão só dele, que começa recolhido**: tocar no nome abre/recolhe; aberto traz meses, salvar/tirar previsto, links e apagar item), `LinksItem` (links de referência do item, com **caixinha para escolher as opções que têm preço**; hook `useLinhasLink`), `AdicionarItem` (botão "+ Adicionar item" acima dos itens; ao rolar e o botão sair de vista vira um botão redondo no canto de baixo à direita; os dois abrem `FormNovoItem` numa janela; hook `useForaDaTela`, com `IntersectionObserver`) |
| Formulários | `FormNovoProjeto`, `FormNovoItem`, `FormEditarProjeto` (nome, situação, observação), `ZonaPerigosaProjeto` (fim da tela: única forma de apagar o projeto, com confirmação); reaproveitam `useEnvioSaude`, `useAcaoRapida` e `camposForm` |
| Ações | `app/projetos/acoes.ts`: `criarProjetoAcao`, `atualizarProjetoAcao`, `apagarProjetoAcao`, `criarItemProjetoAcao`, `apagarItemProjetoAcao`, `salvarPrevistoAcao`, `removerPrevistoAcao`, `adicionarLinksItemAcao`, `escolherLinkItemAcao`, `apagarLinkItemAcao` |
| Services | `services/projetos.ts` (regras, via `ProjetosRepo`), `services/projetos-repo.ts` (banco; leituras `listarProjetos`, `listarItensProjeto`, `listarPrevistos`) |
| Lib (`lib/projetos/`) | `tipos.ts` (tipos, situações, rótulos; `TIPOS_PARA_CRIAR` sem a meta), `validar.ts`, `orcamento.ts` (`montarOrcamento`, `totalPrevistoPorProjeto`), `links.ts` (`validarLinhaLink`, `normalizarEndereco`: só http/https, sem esquema vira https) |
| Banco | `projetos`, `projeto_itens`, `projeto_previsto` (migration `20261130014336_projetos.sql`); `projeto_item_links` (migration `20261130020115_projeto_item_links.sql`, aplicada em homologação; coluna `escolhido` na migration `20261130123326_projeto_links_escolhidos.sql`, aplicada em homologação) |
| Testes | `lib/projetos/*.test.ts`, `services/projetos.test.ts`, `components/FormNovoProjeto.test.tsx`, `PainelProjetos.test.tsx`, `PainelProjeto.test.tsx`, `ZonaPerigosaProjeto.test.tsx`, `LinksItem.test.tsx`; RLS em `supabase/tests/rls_projetos.sql`, `rls_projeto_item_links.sql` e `rls_projeto_links_escolhidos.sql` |

Links: cada item guarda links de referência (título + endereço + preço opcional; até 20 por item, 10 por envio). O preço é só referência e **não** entra no previsto. **Opções escolhidas (30/11):** cada link com preço tem uma caixinha; a soma dos preços das opções marcadas (`somarOpcoesEscolhidas`, em centavos) aparece **à parte** do previsto: no cartão do item (recolhido e aberto) e no topo do projeto ("Opções escolhidas"). Marcar várias é permitido; link sem preço não pode ser escolhido (barrado no service e por `check` no banco). A coluna `escolhido` é lida com tolerância: sem a migration, a tela abre e nada vem escolhido. Começa com uma linha pronta, "+ Adicionar link" abre outra, "Tirar esta linha" remove; linhas em branco são ignoradas e, se uma linha tiver erro, nada é salvo e a mensagem cita o número. Se a migration dos links não estiver aplicada, a tela abre normalmente sem links.

Regras: o previsto é por item e por mês (única por item + mês; repetir o mês troca o valor); nome de item não repete no projeto (sem diferenciar acento ou maiúscula; até 50 itens); apagar um projeto leva só itens e previsto dele, nunca as movimentações do banco. A meta de poupança já existe no banco (`tipo = 'meta'`) mas só aparece como opção quando a tela dela for feita. **Ainda não faz parte desta entrega:** gastos reais, linha na previsão, etapas, cotações, links e meta.

## 11. Importar extratos (`/contas/importar`)
Traz meses anteriores (antes do Pluggy) a partir dos arquivos do app do Nubank, para a conta que já existe. Link no menu ☰ e em Configurações.
- **Fluxo:** escolher a conta de destino (conta corrente ou cartão do banco; contas manuais ficam de fora) e os arquivos (CSV ou OFX, até 15 por vez, 2 MB cada) → o aparelho lê o texto e o servidor devolve a **prévia** (nada é gravado, nada fica guardado) → **Importar** lê os arquivos de novo e grava **um lote por arquivo** → lista "Importações feitas" com **Desfazer** (pede segunda confirmação; apaga o lote inteiro e, por cascata, as marcas de renda dele).
- **Prévia por arquivo:** novos / já existem / ignorados / linhas não entendidas, total por mês, aviso de renda marcada. Arquivo de cartão mostra o **mês da fatura** (vencimento), lido do nome (`Nubank_2026-11-07.csv` → 2026-11) e editável; sem mês válido o botão fica desligado. Arquivo de tipo errado para a conta, ou desconhecido, aparece com o motivo e **impede** a importação inteira.
- **Regras:** repetida = mesmo valor no mesmo dia (cartão: até 1 dia de diferença, por causa do Pluggy) ou mesmo identificador do banco; um arquivo também só enxerga o que os anteriores da lista trazem (arquivo copiado não duplica). Pix de você mesmo de R$ 1.000 ou mais vira **renda** (`ajustes_caixa`); menor que isso é transferência própria (ex.: o Pix "XP 766,59" de 06/07 entra assim; se for investimento, corrigir pelo extrato). Categoria sugerida por palavras; sem palavra conhecida cai em "Para revisar"; as regras do usuário valem por cima.
- **Gravação:** `importada = true`, `pluggy_id` nulo, `lote_id`, `id_externo`; cartão leva `fatura_mes_previsto`. Falha no meio apaga o lote (nada pela metade). A sincronização do Pluggy nunca toca nas linhas importadas.
- **Código:** `lib/financas/importar/` (leitores, `duplicadas`, `sugerir`, `preparar` = prévia pura) · `services/importacao.ts` (regras) + `importacao-repo.ts` (banco) · `app/contas/importar/{page,acoes}.ts` · `hooks/useImportar.ts`, `useDesfazerImportacao.ts` · `components/{ContasImportar,PainelImportar,FormImportar,PreviaImportacao,ListaImportacoes}.tsx`. `next.config.ts` sobe o limite de ação do servidor para 8 MB (padrão 1 MB).
- **Testes:** `preparar.test.ts`, `importacao.test.ts`, `FormImportar.test.tsx`, `ListaImportacoes.test.tsx`, mais os testes de leitores já existentes. O teste de RLS `supabase/tests/rls_importacao_extratos.sql` precisa ser rodado pelo Célio na homologação.

## 11. Cabeçalho dos módulos e temas (feat/cabecalho-limpo-e-temas)

**Substitui** as descrições de "topo azul", `CabecalhoAzul`, `MenuTopo` e logo no topo, mais acima (histórico). Decisões do Célio de 01/12: dentro dos módulos não há marca; o cabeçalho é limpo e focado na ferramenta, como no app de referência.

| Peça | O que faz |
|---|---|
| `CabecalhoModulo` (era `CabecalhoAzul`) | Barra clara: **☰** à esquerda (`MenuLev`), seta **‹** de voltar ao lado do ☰ nas telas internas (`voltar`), **título** no centro (ou **‹ Mês ano ›** quando há `mes`, com o chip "Hoje" embaixo fora do mês atual) e **⋮** à direita (`MenuAcoes`). Sem logo. `modulo` (`contas` padrão, ou `projetos`) decide o nome na barra quando o título é o rótulo de um número e as ações do ⋮ |
| Card dos números | `valor`, `colunas`, `detalhes`, `grafico` e `children` entram num card logo abaixo da barra (os três saldos da aba Mês, o gráfico, os atalhos do cartão). Mesmas regras de cálculo; só mudou o lugar e o visual. A prop `compacto` deixou de existir |
| `MenuLev` (☰) | Folha que sobe de baixo (`FolhaMenu`): Início, Contas, Projetos, Configurações, **Tema** (`SeletorTema`: Automático, Claro, Escuro) e **Sair** |
| `MenuAcoes` (⋮) | Ações das telas do módulo (`ACOES_POR_MODULO` em `lib/menu-lev.ts`): em Contas, só lançar à mão (a navegação ficou nas listas das telas, seção 20). Em Projetos ainda não há ações, então o ⋮ nem aparece |
| Temas | `lib/tema.ts` (regra pura, `SCRIPT_TEMA`), `hooks/useTema.ts` (estado no `localStorage`, classe `dark` no `<html>`), `SeletorTema`. Cores por tema em `app/globals.css` (`--tema-*` e a escala `zinc` remapeada em `:root.dark`) |

**Tela do cartão no desenho do app de referência (01/12):** `CabecalhoModulo` ganhou `mesAbaixo` (o mês numa linha própria logo abaixo da barra, sublinhado, com o chip "Hoje" à direita; a barra mostra o `titulo`) e `titulo`. Usado em `/contas/cartao` (lista) e `/contas/cartao/[id]` (`PainelCartao`). Ordem da tela do cartão: aviso "Confirme a fatura" (se houver), card do cartão, **4 atalhos** (`AcoesCartao`: Compras, Conferir, Faturas, **Analisar**), pagamentos, faixa de faturas, "Já comprometido", **"Gastos por categoria"** (`#analise`: ícone, total e barra por categoria; cada linha filtra as compras daquela categoria), e as compras, ainda agrupadas por dia, agora com o **ícone da categoria** (`IconeCategoria`, regra em `lib/financas/icone-categoria.ts`: ícone por grupo, cor própria para cada categoria do Lev e fixa por nome para as criadas pela pessoa). Barra do cartão só com ⋮ (sem lápis nem gráfico). Testes: `PainelCartao.test.tsx`, `CabecalhoModulo.test.tsx`, `lib/financas/icone-categoria.test.ts`.

**Telas com mês não têm a seta ‹ de voltar (01/12):** quando há troca de mês (extrato, cartão, categoria), a barra mostra só ☰ ‹ mês › ⋮; o `voltar` é ignorado ali (decisão do Célio: ficava ao lado das setas do mês). Volta-se pelo botão do celular ou pelo menu. Telas sem mês (Configurações e suas telas) mantêm a seta.

**Contas que aparecem (`/contas/configuracoes/contas-que-aparecem`):** o Célio escolhe quais contas aparecem na lista do card Contas da aba Mês. Uma chave por conta (`FormContasQueAparecem`). Fica **só neste aparelho** (`localStorage`, chave `lev-contas-ocultas`, sem migration): guarda as contas *escondidas*, então conta nova aparece sozinha. Esconder **só tira da lista**: o Total, os saldos do topo e entrou/saiu continuam somando todas; o card avisa "O total inclui N contas escondidas" com o link "Mudar". Peças: `lib/contas-visiveis.ts` (regra pura), `hooks/useContasOcultas.ts`, `ListaContas` (a lista e o Total, no lugar do que era da `VisaoGeral`; invisível na primeira pintura para não piscar), `PainelContasQueAparecem` + loader `ContasQueAparecem`, item em `lib/configuracoes.ts` e no ⋮ (`lib/menu-lev.ts`). `lib/financas/conta-visual.ts` guarda a letra e a cor do círculo de cada conta. Testes: `contas-visiveis.test.ts`, `ListaContas.test.tsx`, `FormContasQueAparecem.test.tsx`, `PainelConfiguracoes.test.tsx`.

Fica fora: a home, `entrar`, `verificar` e `seguranca/configurar` mantêm a marca (mas seguem o tema). O `Logo` continua nelas.
Telas que antes sobrepunham o topo azul (`-mt-8`) agora usam `mt-4`.
Testes: `CabecalhoModulo.test.tsx`, `MenuLev.test.tsx`, `SeletorTema.test.tsx`, `lib/menu-lev.test.ts`, `lib/tema.test.ts`, `tests/padrao-visual.test.ts` (tokens).
**Ainda por fazer:** conferir cada tela de Contas e Projetos no tema escuro com dados reais (as cores de aviso — vermelho, âmbar, verde — foram remapeadas, mas só a aba Mês e Configurações foram vistas por foto); ações do ⋮ em Projetos quando houver.

## 12. Padrão dos três valores e tela Investimentos (feat/valores-em-destaque)
- `components/TrioDeValores.tsx`: três números lado a lado, pontas menores e o do meio em destaque (cai para `text-lg` se passar de 12 caracteres, para caber em 360px). Usado no cabeçalho (`colunas`), em `ResumoCartao` (Limite · Limite usado · Disponível) e em `PainelCartoes` (Já comprado · Parcelas · Total). Telas novas com 3 números devem usá-lo.
- Investimentos: título "Investimentos"; topo = Aplicado · Total investido · Lucro (os dois das pontas contam só as aplicações em que o banco informa o valor aplicado, o card "Como o total se divide" explica); gráfico, barras e abas usam as cores do tema (`lev-destaque`, `lev-ouro`) e não mais azul fixo; ⋮ "Ir para" leva a Onde está o dinheiro, Evolução e Suas aplicações (`ACOES_TELA_INVESTIMENTOS`); o texto fixo "tudo está no Nubank" saiu.
- Um card só, "Suas aplicações" (`AplicacoesInvestimentos`): filtro Todos · Clear · Nubank... (`useFiltroInstituicao`); abaixo, classe (Ações, Fundos imobiliários, Renda fixa...) > ativo (ticker, com % da classe e do total; FIIs mostram o nome do fundo) e "Dar categoria". Com uma instituição escolhida, total e % passam a ser dela. O card "Onde está o dinheiro", as abas Tipo/Instituição/Valor e o hook `useAgruparPor` saíram.
- **Substituído pela seção 12a:** o card "Suas aplicações", o filtro de instituição, o card "Como o total se divide", a Evolução e o ⋮ "Ir para" da tela de Investimentos saíram.
- A instituição vem da conexão: nome da conta corrente dela + apelido de "Nomes dos bancos" (XP → Clear). Sem migration. Ações e FIIs vêm separados pelo `subtipo` do Pluggy (STOCK / REAL_ESTATE_FUND). O Pluggy só traz saldo por ticker (sem quantidade, preço médio nem lucro).

## 12a. Investimentos: Instituição → tipo de ativo → ticker (feat/investimentos-instituicao-tipo-ticker)
Decisões do Célio (02/12): a tela estava bagunçada; a visão geral mostra as proporções e, ao tocar numa instituição, abre os detalhes.
- **Visão geral** (`/contas/investimentos`, `PainelInvestimentos`): trio Aplicado · Total investido · Lucro da carteira toda; sob o trio, `NotaAplicado` (frase curta, só quando há aplicações sem valor aplicado informado: Aplicado e Lucro contam só as que informam); um card "Por instituição" com a rosca (`RoscaProporcoes`) e a lista (cor, nome, % do total, valor, ›). Cada linha é um link para a instituição.
- **Instituição** (`/contas/investimentos/[instituicao]`, `PainelInstituicao`, com a seta ‹ para a visão geral): trio só dela; rosca por tipo (Ações, Fundos imobiliários, Renda fixa...); cada tipo é um bloco recolhível (`<details>`, o maior começa aberto) com os ativos: ticker (renda fixa mostra o nome do título; FII traz o nome do fundo), valor, lucro quando o banco informa, % do tipo, % da instituição e "Dar categoria". Os dados vêm de `arvoreInvestimentos` da carteira inteira, então "dar a mesma categoria aos outros do mesmo tipo" continua valendo para todas as instituições.
- **Endereço:** `slugInstituicao` ("Bolsa (B3)" → `bolsa-b3`); slug sem instituição com saldo = 404 (`notFound()` no loader, fora de `try/catch`). `dadosDaInstituicao` (puro) devolve a instituição, o trio dela e as categorias sugeridas.
- **Rosca:** SVG próprio, até 6 partes; da 6ª em diante (se houver mais de 6) viram "Outros" em cinza, e a lista ao lado mostra todas (`fatiasDaRosca`, `ehOutros`, `corDaPosicao`). Cores em `--tema-serie-1..6` e `--tema-serie-outros` (`app/globals.css`, claro e escuro), validadas para daltonismo; o valor e o nome de cada parte ficam sempre visíveis na lista (as cores sozinhas não bastam).
- **Saíram da tela:** Evolução, card "Como o total se divide", chips de filtro (`AplicacoesInvestimentos` e `useFiltroInstituicao` removidos) e o ⋮ "Ir para" (`ACOES_TELA_INVESTIMENTOS` removido; o ⋮ volta às ações padrão de Contas). A foto diária (`historico_investimentos`) continua sendo gravada e `evolucaoInvestimentos` / `listarHistoricoInvestimentos` continuam no código, **sem uso na tela**, para a Evolução poder voltar.
- **Esqueleto:** as duas rotas usam `EsqueletoContas variante="investimentos"` (barra, card com os três números e a nota, card com título, anel da rosca e três linhas), no lugar do esqueleto "mês". O anel é uma borda (não um bloco `Pulso` com `rounded-full`, porque o `rounded-lg` do `Pulso` vence). Teste em `EsqueletoContas.test.tsx` (inclui conferir que as duas rotas usam a variante).
- Sem migration e sem mudar dado. Testes: `investimentos-telas.test.ts`, `PainelInvestimentos.test.tsx`, `PainelInstituicao.test.tsx`, `RoscaProporcoes.test.tsx`, `EsqueletoContas.test.tsx`.
- **Ainda por fazer:** conferir as duas telas com os dados reais (as fotos foram com dados de exemplo); decidir se a Evolução volta (e onde).

## 13. Diagnóstico do que o Pluggy envia de investimentos
- `scripts/diagnostico-pluggy-investimentos.mjs`: só leitura. Roda na máquina do usuário (`node --env-file=.env.local scripts/diagnostico-pluggy-investimentos.mjs`) e imprime, por conexão e por tipo/subtipo, quais campos vieram preenchidos e os tipos de movimento. Não imprime saldos, nomes, ids nem chaves.
- O mapeador (`services/pluggy/mapeadores.ts`) só lê saldo, valor aplicado, lucro, emissor e data; quantidade, preço da cota, impostos, taxas e movimentos hoje não são lidos nem guardados.

## 14. Saúde financeira: leituras na tela, configurações no ⋮ (feat/saude-painel-e-configuracao)
- Topo no padrão do trio: Renda · Ainda dá para gastar (ou "Passou da renda em", em vermelho) · Gasto. Sem renda, mostra "Falta a renda" e o card "Comece pela renda" (único formulário que continua na tela, por ser o primeiro passo).
- Renda da casa saiu do card e vive na folha do ⋮ "Configurar saúde financeira" (`ConfiguracaoSaude`). Os tetos moravam ali também; desde a seção 17 vivem na tela de Orçamentos e a folha só aponta para ela.
- Teto sugerido pela média: `mediaPorGrupo` (lib/financas/saude.ts) = média mensal de cada categoria nos últimos até 3 meses completos (ignora o mês atual e o primeiro mês se a leitura começou no meio dele; divide pelos meses completos com gasto). `sugerirTeto` arredonda para cima de 10 em 10. Na tela de Orçamentos (seção 17) a sugestão já vem preenchida; nada é gravado sem o toque em "Confirmar todos".

## 15. Trios nas telas de Contas (feat/titulos-e-trios-contas)
- Extrato da conta: Entrou · Saldo (centro) · Saiu; categoria do mês: Compras · Gastos (centro) · Do que saiu; cartão previsto: Já comprado · Total (centro) · Parcelas. O previsto da lista de cartões (`PainelCartoes`) segue a mesma ordem. Todos usam `TrioDeValores` pelo `colunas` do cabeçalho, com o nome da tela no título e o seletor de mês logo abaixo (`mesAbaixo`).
- Ficaram como estão, por terem número único ou quatro valores: categoria prevista (Parcelas, Já comprado e Média ao lado do total), detalhes do cartão, lista de cartões e telas de configuração.

## 16. Tags nos gastos e "fora da média" (feat/tags-e-fora-da-media)
- Tag = nome + período opcional + "fora da média" (ex.: "Viagem Gramado", "Aniversário da mãe"). Telas: `/contas/tags` (lista com total de cada uma e formulário para criar) e `/contas/tags/[id]` (trio Compras · Total gasto · Maior compra; "Compras do período" com as sugestões, todas marcadas, para você desmarcar e confirmar; compras já marcadas, com "Tirar da tag"; divisão por categoria; ⋮ "Configurar tag" para ajustar ou apagar). Entrada (desde a lista padrão, 06/12): **Configurações > Categorias e tags > Tags** e o card **Analisar** da aba Mês; o ⋮ de Contas não navega mais. "Configurar tag" continua no ⋮ da própria tela da tag. Para conferir uma soma (viagem, festa): o total da tag soma só gastos de verdade pela data da compra; confira as sugestões do período e a divisão por categoria.
- Só entram na tag gastos de verdade (`natureza = gasto`); entrada, pagamento de fatura e transferência entre contas suas ficam de fora. O período usa a data da compra.
- Fora da média: o gasto continua no mês, no "Onde o dinheiro foi" e em todos os totais, mas `mediaGastoMensal` (reserva) e `mediaPorGrupo` (teto sugerido) ignoram as compras marcadas (`TransacaoBruta.foraDaMedia`).
- Banco: migration `20261201172648_tags.sql` (tabelas `tags` e `tag_transacao`, RLS só de leitura para a casa; gravação pelo serviço). **Aplicada em `lev-homologacao` em 01/12/2026** (registrada como `20261201172648`). Enquanto a tabela não existir (outro ambiente), a leitura devolve vazio (`TABELA_AUSENTE`) e o app segue normal.
- Código: `lib/financas/tags.ts` (regras puras), `services/tags.ts` + `tags-repo.ts` (validação e gravação), ações em `app/contas/acoes.ts`.
- Próximo passo combinado: subcategorias dentro dos grupos (Casa e contas > Condomínio, Energia, Internet), sugeridas pelo Lev e criadas por você.

## 17. Orçamentos: tetos por categoria e subcategoria (feat/orcamentos-subcategorias)
- **Tela:** `/contas/orcamentos` ("Orçamentos"), aberta pelo ⋮ da Saúde (linha "Orçamentos por categoria", antes das ações de sempre de Contas) e pelo link na folha "Configurar saúde financeira", que agora só tem a renda. Cabeçalho `CabecalhoModulo` com "voltar" para a Saúde.
- **Linhas:** cada categoria é um bloco recolhível (`<details>`). Com média nos meses anteriores vem **aberto e pré-preenchido** com a média arredondada para cima de 10 em 10 (`sugerirTeto`); dentro dele, as subcategorias que também têm média (mais as que já têm teto salvo). Sem média, o bloco vem **recolhido** e o campo vazio. Se já há teto salvo, o campo mostra o salvo (vale mais que a sugestão) e o resumo da linha diz "Salvo R$ X".
- **Confirmar:** nada é gravado ao abrir ou digitar. "Confirmar todos (N)" grava de uma vez só as linhas **novas ou alteradas** (campo vazio = não mexe; linha igual ao que já está salvo não é reenviada). Sem nada novo, avisa e não chama o servidor. "Remover teto" aparece só onde há teto salvo.
- **Média:** `mediaPorGrupo` e `mediaPorSub` (lib/financas/saude.ts) usam os até 3 últimos meses completos, ignoram as compras de tags "fora da média" e dividem pelos meses completos com gasto. A subcategoria é a de `classificar(...).sub` (regra da pessoa vence a do banco). `gastosPorSub` dá o gasto de um mês por subcategoria.
- **Excluir linha e recolher (04/12):** cada categoria e subcategoria tem "Excluir linha" (com confirmação): some da lista, mesmo com média, e leva o teto salvo junto (excluir a categoria leva as subcategorias). Não volta pela tela. Fica guardado em `orcamentos_excluidos` (`sub` vazio = a categoria inteira; migration `20261204004209_orcamentos_excluidos.sql`, **aplicada em homologação em 04/12**, teste de RLS ok). `montarOrcamentos` recebe `excluidos`; leitura tolerante à tabela ausente. Botão "Recolher todas / Abrir todas" no topo (o que foi digitado não se perde). Ação `excluirOrcamentoLinhaAcao`.
- **Incluir linha (04/12):** "Incluir categoria" (topo) e "Incluir subcategoria" (dentro de cada categoria) abrem um mini formulário com nome e teto (obrigatório, > 0) e gravam na hora (`incluirOrcamentoLinhaAcao`, sem migration nova). Categoria nova vira **categoria de verdade** (a mesma de Categorias, via `criarCategoria`); nome que já existe (sem olhar caixa e acento) usa o nome existente. Se o nome era de uma linha excluída, **ela volta** (apaga a linha de `orcamentos_excluidos`), o que serve para trazer de volta. Subcategoria é só o teto dentro da categoria; se a categoria está excluída, pede incluí-la antes. O Enter nos campos inclui a linha (não confirma todos os tetos).
- **Saúde:** o card "Orçamento por categoria" passa a mostrar também as subcategorias que têm teto ("Casa e contas › Energia"), no mesmo ranking por % usada; subcategoria sem teto não aparece.
- **Código:** `lib/financas/orcamentos.ts` (`montarOrcamentos`, `chaveOrcamento`; puro), `services/orcamentos.ts` (`salvarOrcamentos` valida o lote inteiro antes de gravar e repete-seguro; `removerOrcamentoSub`) e `orcamentos-repo.ts` (`listarOrcamentosSub`, tolerante à tabela ausente: 42P01/PGRST205), ações `salvarOrcamentosAcao` e `removerOrcamentoSubAcao`, hook `useFormOrcamentos`, componentes `ContasOrcamentos` (loader), `PainelOrcamentos` e `FormOrcamentos`.
- **Banco:** migration `20261201175256_orcamentos_subcategoria.sql` (tabela `orcamentos_subcategoria`, PK casa + grupo + sub, RLS só de leitura para a casa) — **aplicada em `lev-homologacao` em 01/12/2026**; teste de RLS `supabase/tests/rls_orcamentos_subcategoria.sql` rodado (membro aal2 vê, aal1/estranho/anon não, escrita negada). Em ambiente sem a tabela a tela abre e funciona para categorias.
- **Testes:** `lib/financas/orcamentos.test.ts`, `saude.test.ts` (médias e tetos por sub), `services/orcamentos.test.ts`, `components/FormOrcamentos.test.tsx`, `PainelSaude.test.tsx`.

## 18. Projetos: gastos reais marcados (feat/projetos-gastos-reais)
- **O que faz:** a pessoa marca uma compra do banco ou do cartão como "de um projeto" (e, se quiser, de um item do orçamento). A compra segue como compra normal nas Contas; a marca só liga ela ao projeto.
- **Onde marcar:** extrato da conta e tela do cartão (link "É de um projeto?" em cada compra; vira "Projeto: Nome" quando marcada) e tela do projeto (seção "Gastos do projeto" > "+ Adicionar compra", que lista as compras dos últimos 3 meses ainda sem projeto). A aba Mês fica de fora (decisão do Célio). Componente único `MarcarProjeto` + hook `useMarcarProjeto`.
- **Parcelada:** a janela vem com "Valer para todas as parcelas" marcada. Grava uma `chave_parcela` (descrição sem o "n/m", normalizada + total de parcelas + conta; o valor fica de fora). Vale para as parcelas já lidas e para as que chegarem. Marca própria de uma parcela vence a marca da chave. Desmarcar tira as duas.
- **Só compra de verdade:** gasto ou estorno (`podeMarcarProjeto`). Entrada, pagamento de fatura, transferência entre contas suas e investimento não. Entrada na conta corrente é recusada também no serviço.
- **Gasto do projeto:** `gastosDoProjeto` soma por projeto, por item, "sem item" e por mês do caixa (no cartão, o mês da fatura). `previstoXGasto` compara com o orçamento (falta negativa = passou). Tela do projeto mostra o gasto no cabeçalho, previsto x gasto por item e a lista de compras marcadas (cada uma editável).
- **Fora da média:** compra marcada ganha `foraDaMedia` em `listarTransacoes` (mesmo critério das tags): não entra nas médias nem nos tetos sugeridos, mas continua nos totais do mês.
- **Leitura tolerante:** se a tabela `projeto_gastos` ainda não existe (migration não aplicada), `listarMarcasProjeto` devolve vazio e as telas funcionam sem marcas.
- **Código:** `lib/projetos/gastos.ts` (puro: `chaveParcela`, `podeMarcarProjeto`, `gastosDoProjeto`, `previstoXGasto`, `comprasSemProjeto`), `services/projeto-gastos.ts` (`marcarGastoProjeto`, `desmarcarGastoProjeto`; sem upsert: confere, atualiza ou cria), `services/projeto-gastos-repo.ts` (`listarMarcasProjeto`, `criarProjetoGastosRepo`), `listarOpcoesProjeto` em `services/projetos-repo.ts`, ações `marcarGastoProjetoAcao`/`desmarcarGastoProjetoAcao` em `app/projetos/acoes.ts`, `components/MarcarProjeto.tsx`, `GastosDoProjeto.tsx`.
- **Banco:** migration `20261201181027_projeto_gastos.sql` (tabela `projeto_gastos`: `transacao_id` OU `chave_parcela`, índices únicos parciais, RLS só de leitura para a casa) e teste `supabase/tests/rls_projeto_gastos.sql`. **Aplicada em `lev-homologacao` em 01/12/2026** (com "pode aplicar"); teste de RLS ok (membro_aal2=1, aal1=0, estranho=0, anon erro, escrita negada, duas marcas na mesma compra negada, marca vazia negada, apagar projeto leva a marca); advisors só com os 2 avisos antigos; dados intactos (241 transações, 53 investimentos, 4 contas, 1 projeto).
- **Testes:** `lib/projetos/gastos.test.ts`, `services/projeto-gastos.test.ts`, `components/MarcarProjeto.test.tsx`, `GastosDoProjeto.test.tsx`.

## 19. Projetos: linha "Projetos" na previsão (feat/projetos-previsao)
- **O que faz:** nos meses futuros da aba Mês, a previsão ganha o que os projetos ainda devem pedir: o previsto de cada item no mês menos o que já foi comprado e marcado naquele item. Entra no gasto previsto e tira da sobra e dos saldos previstos. Regras e decisões em [`projetos.md`](projetos.md), "Entrega 3".
- **Regra (`lib/financas/previsao-projetos.ts`, pura):** `projetosDoMes(planejados, gastos, mes)`: por item, `max(0, previsto − gasto marcado do item)`; compra sem item não abate; devolve o total e uma linha por projeto (previsto, já comprado, falta).
- **Preparo (`lib/projetos/previsao.ts`, pura):** `projetosParaPrevisao(projetos, itens, previstos)` mantém só "planejando" e "andando" e monta o previsto de cada item por mês.
- **`montarPrevisao`** ganhou o último parâmetro `planejados` e devolve `totalProjetos` e `projetos`. `gastoPrevisto` = média na conta + fatura + projetos (`saiDaConta` e `fatura` não mudam). Gasto marcado do mês = compras marcadas do mês de caixa + parcelas projetadas de compras marcadas (`ParcelaPrevista.projeto`). Compra `foraDaMedia` (projeto ou tag) fica fora da média e não desconta a média do cartão.
- **Tela:** `PainelPrevisao` mostra o bloco "Projetos", a linha em "Como chegamos nisso" e a seção "Projetos neste mês" (um link por projeto). Só aparecem quando há algo a pagar. `ContasDoMes` lê projetos, itens e previsto só nos meses futuros; se a leitura falhar, a previsão segue sem projetos. A aba Cartão (`ContasDoCartao`, `ContasCartoes`) não passa projetos.
- **Testes:** `previsao-projetos.test.ts`, `lib/projetos/previsao.test.ts`, bloco "montarPrevisao: projetos" em `previsao.test.ts`, `PainelPrevisao.test.tsx`. Sem migration e sem dados novos.

## 20. Gráficos do saldo e esqueletos de carregamento (feat/graficos-e-skeleton)
- **Gráfico do saldo (`GraficoSaldo`, 01/12, a partir da imagem de referência do Célio):** eixo lateral com 4 valores igualmente espaçados do menor ao maior (sem "R$" e sem centavos, ex.: `44.040`), datas **dd/mm** embaixo, bolinhas e curva suave com o preenchimento esmaecendo. **Mês em andamento:** os **últimos 7 dias**, uma bolinha por **movimentação** (saldo logo depois de cada uma; a posição segue a hora real, 12h para lançamento à mão; a linha termina em "agora"), sem linha prevista (o previsto do fim do mês continua nos números do topo); a janela pode atravessar a virada do mês (`serieSemana`). **Mês fechado:** o mês todo, um ponto por movimentação (sem amostrar; `amostrar-saldo.ts` foi removido), com o **saldo inicial e o final** marcados e escritos (`serieDoMes`). **Mês futuro:** linha tracejada reta do inicial ao previsto, com as duas pontas marcadas (`serieFutura`). `PontoSaldo.dia` agora é fracionário (posição no eixo em dias). `SerieSaldo` ganhou `eixo` (rótulos de baixo) e `marcar` (`'todos'` ou `'extremos'`), opcionais: série sem eles usa os rótulos do mês inteiro. `ContasDoMes` escolhe a série (`mes === hoje` usa a semana).
- **Eixos (`lib/financas/eixo-saldo.ts`, puro):** `ticksDoEixo`, `formatarTick` (com centavos só se a variação for menor que R$ 10), `eixoDoMes` (dia 1, de 7 em 7 e o último dia), `diaMesCurto`.
- **Esqueletos (`components/EsqueletoContas.tsx`):** blocos cinza pulsando (`motion-safe:animate-pulse`, escondidos do leitor de tela, que ouve só "Carregando…"). `EsqueletoContas` tem duas variantes: `lista` (padrão) e `mes` (cartão com gráfico, três números e quatro blocos; usada em Mês, Cartão, Investimentos e Saúde). `EsqueletoHome` e `EsqueletoResumoHome` (tela inicial) e `EsqueletoCartaoUnico` (configurar o segundo aparelho) trocaram os textos "Carregando…". Todas as telas já tinham `Suspense`; nenhuma ficou sem esqueleto. As telas `entrar` e `verificar` não leem dados, então não têm.
- **Testes:** `eixo-saldo.test.ts`, `serie-saldo.test.ts` (bloco `serieSemana`), `GraficoSaldo.test.tsx` (reescrito), `EsqueletoContas.test.tsx`.

## 20. Lista padrão (feat/lista-padrao)

O modelo de Configurações virou o padrão de navegação: `ListaDeCards` desenha cards com rótulo de seção e linhas com ícone, título, descrição, valor ou aviso à direita e seta. Plano e decisões em [`passagem-lista-padrao.md`](passagem-lista-padrao.md). Dados em `lib/` (`lista-padrao.ts`, `listas-contas.ts`, `configuracoes.ts`, `menu-lev.ts`); ícones por nome em `components/icones-lista.ts`.

- **Telas de Contas:** números no topo e lista embaixo: Mês (Analisar, Cuidar dos dados), Cartão (Cuidar do cartão), Saúde (Acompanhar, com o contador da Conferência) e Investimentos (Dados).
- **☰ e ⋮:** a `FolhaMenu` usa a mesma lista (`variante="folha"`). No ☰, Tema é uma linha com o valor atual (`LinhaTema`) e Sair um card à parte. Faltando o segundo aparelho, o aviso aparece na própria linha "Cadastrar outro aparelho" (descrição e ponto de atenção), sem um segundo link. O ⋮ de Contas ficou só com "Lançar gasto ou entrada à mão" (e o painel da tela, quando há); a navegação saiu dele.
- **Projetos, Veículos e Tags (entrega 3):** as linhas usam o mesmo desenho (`itemDeProjeto`, `itemDeVeiculo`, `itemDeTag`); a tela do cartão ganha a lista "Cuidar do cartão". Cofre e Quadro seguem com abas (decisão em `passagem-lista-padrao.md`).
- **Home (entrega 2):** as ferramentas viram um card "Ferramentas" no mesmo modelo (`listaDasFerramentas`); o `FerramentaCard` saiu.
- **Testes:** `ListaDeCards.test.tsx`, `listas-contas.test.ts`, `lib/ferramentas.test.ts`, `MenuLev.test.tsx`, `CabecalhoModulo.test.tsx`, `PainelMes|Cartoes|Saude|Investimentos.test.tsx`.

## Onde mexer quando alguém pedir...

| Pedido | Vá em |
|---|---|
| "Mudar um texto ou visual da tela X" | `components/PainelX.tsx` (e o teste ao lado) |
| "Mudar uma conta ou regra (o que conta como gasto)" | `lib/financas/` (`resumo-mes.ts`, `classificar.ts`) |
| "Nova categoria padrão (do Lev)" | `lib/financas/categorias.ts` |
| "Categorias criadas pelo usuário" | `GerenciarCategorias`, `personalizacao.ts` |
| "Card recolhível" | `components/SecaoRecolhivel.tsx` (usado em "Onde o dinheiro foi") |
| "Novo campo vindo do banco" | migration + `services/pluggy/mapeadores.ts` + `banco-repo.ts` + `financas-repo.ts` |
| "Nova gravação do usuário" | receita "Adicionar uma gravação" em `arquitetura.md` |
| "Cor, fonte, tema claro/escuro" | `app/globals.css` (tokens e tema escuro), `lib/tema.ts` |
| "Cabeçalho ou menus de uma tela" | `components/CabecalhoModulo.tsx`, `MenuLev.tsx`, `MenuAcoes.tsx`, `lib/menu-lev.ts` |
| "Lista de atalhos no modelo de Configurações (cards com ícone, título, descrição e seta)" | `components/ListaDeCards.tsx`, `lib/lista-padrao.ts`, `lib/listas-contas.ts` (seção 20) |
| "Projetos, itens e previsto do projeto" | `lib/projetos/`, `services/projetos.ts`, `components/PainelProjeto.tsx` |
| "Importar extratos, regras de repetida/renda/categoria" | `lib/financas/importar/` (puro) e `services/importacao.ts`; tela em `components/FormImportar.tsx` |
| "Outra pessoa/casa" | `obterCasaId` em `services/personalizacao-repo.ts` e `banco-repo.ts` (hoje assume uma casa) |

### Projetos no padrão do cabeçalho (feat/projetos-padrao)
Lista e tela do projeto usam o `CabecalhoModulo` como as Contas: ☰ · título · ⋮. Na **lista** o título é "Projetos" e o ⋮ tem "Novo projeto" (`/projetos?novo=1`, que abre a lista com o formulário já aberto; a página lê `searchParams` dentro do Suspense). Na **tela do projeto** o título da barra é o nome do projeto, o card traz "Previsto" com o total, tipo e situação, e o ⋮ pula para "Orçamento previsto" e "Plano por mês" (âncoras `#orcamento`, `#plano`) e, no fim, tem "Configurações do projeto", que abre uma folha com os dados, o tipo e a zona de perigo (a seção recolhível saiu da tela). O cabeçalho ganhou a prop `painel` (linha no fim do ⋮ que abre uma folha com o conteúdo). O `CabecalhoModulo` ganhou a prop `acoes` (ações do ⋮ da tela, no lugar das do módulo); os dados ficam em `lib/menu-lev.ts` (`ACOES_LISTA_PROJETOS`, `ACOES_TELA_PROJETO`).

### Conferir fatura em cards (feat/conferir-em-cards)
A tela de conferência (`/contas/configuracoes/conferir-fatura`) troca de mês pela **barra** (`mes` + `mesAbaixo` no `CabecalhoModulo`, até a fatura aberta, "Hoje" volta para ela); a faixa de faturas que deslizava saiu e o componente `FaixaFaturas` foi removido (o tipo `ResumoFatura` agora mora em `lib/financas/fatura-exata.ts`). O conteúdo virou cards separados: **Conferir com o app do cartão** (`ConferirComApp`, sem retrátil: compras lidas, diferença e o formulário do total), **Nesta fatura (n)** e **Perto do fechamento** (`ConferenciaCompras`, um card para cada lista), e o link "Ver as compras do cartão". `ContasConferirFatura` não monta mais a lista de faturas (passa `mesAberta`).

### Mês atual: cartão em andamento (feat/mes-cartao-em-andamento)
Na aba Mês, **só no mês atual**, um card "Cartão: o que está sendo gasto" mostra as compras da fatura que está recebendo as compras de agora, com total, fechamento, vencimento e a lista (as 10 mais recentes; "Ver todas" abre o resto). O motivo: pelo caixa o mês atual mostra a fatura que **vence** nele (já fechada, com as compras do mês passado), e as compras de agora iam para o mês seguinte, obrigando a avançar o mês para ver a descrição. Os números do caixa **não mudam** (a regra "o cartão conta no mês em que a fatura vence" continua), e os meses passados ficam como estavam. Regra (`lib/financas/cartao-andamento.ts`): `mesEmAndamento` = a primeira fatura, a partir da que vence no próximo vencimento, cujo fechamento ainda não chegou (o fechamento digitado do mês vale); `cartaoEmAndamento` reaproveita `montarPainelCartao`. Peças: `CartaoEmAndamento` (desenho), `PainelMes` (prop `andamento`), `ContasDoMes` (só com cartão conectado). `vencimentoDaFatura` foi exportada de `fatura.ts`. Testes: `cartao-andamento.test.ts`, `CartaoEmAndamento.test.tsx`, `PainelMes.test.tsx`.

### Mês: "Onde o dinheiro foi" pela data da compra e saldos com destaque no central (feat/mes-por-data-da-compra)
O card "Onde o dinheiro foi" da aba Mês (e a lista de uma categoria, `/contas/categoria`) passou a mostrar **só o que foi gasto naquele mês, pela data da compra**: a compra no cartão conta no mês em que foi feita, não no da fatura (`montarPainel` e `gastosDaCategoria` sem a configuração do cartão). Assim o mês atual mostra o que está sendo gasto agora. Continua valendo o pagamento de fatura fora dos gastos. **Não mudou**: os quatro números do caixa ("Como chegamos nisso", a fatura entra no mês em que vence), a previsão dos meses futuros, a aba Cartão e a tela do cartão. Nos três saldos do topo, os das laterais ficaram menores (`text-sm`) e o central em destaque (`text-xl`, `text-lg` se o valor for longo); as colunas são `auto / 1fr / auto`. Testes: `painel.test.ts` (compra no cartão no mês da compra), `PainelMes.test.tsx`.


### Subcategorias — parte 1 (feat/subcategorias)
Dentro de cada grupo (ex.: Casa e contas › Condomínio, Energia, Internet) a compra pode ter uma **subcategoria**. Regras: (1) quando o banco informa a categoria, o Lev preenche sozinho (`lib/financas/subcategorias.ts`: Electricity→Energia, Internet→Internet, Mobile→Celular, Gas stations→Combustível…); a subcategoria do banco só vale enquanto a compra está no grupo dele. (2) A pessoa corrige uma vez no editor da compra (`EditorCategoria`, campo "Subcategoria (opcional)" com as sugeridas do grupo + as já criadas + campo para criar), e vale para as parecidas pelo mesmo "nome do estabelecimento" da categoria. A regra da pessoa vence a do banco. (3) A tela da categoria (`/contas/categoria`) mostra o card "Por subcategoria" quando há alguma no mês (`GastosDaCategoria.porSub`, soma bate com o total) e a subcategoria em cada compra. Sugestões por grupo em `SUGESTOES_POR_GRUPO` (Casa e contas, Carro e transporte, Comer fora, Saúde, Compras); Condomínio/Água/Gás o banco não identifica, a pessoa ensina uma vez.
**Banco:** migration `20261201172655_subcategorias.sql` (coluna nula `sub` em `regras_categoria`) — **aplicada em `lev-homologacao` em 01/12/2026** (registrada como `20261201172655`). Em ambiente sem a coluna, a leitura e a gravação seguem como antes (códigos 42703 tratados em `personalizacao-repo.ts`), só sem subcategoria. A parte 2 (tetos e médias por subcategoria) está na seção 17.


**QR do segundo aparelho (01/12):** o `supabase-js` já devolve `qr_code` com o prefixo `data:image/svg+xml;utf-8,`; o Lev acrescentava de novo e a imagem quebrava. `comoImagem` em `services/segundoFator.ts` só prefixa se vier SVG puro.

**Contas individuais (01/12):** ver `docs/passagem-familia.md`. Passo 1 feito: tela `/seguranca/senha` (☰ → Trocar senha). Passo 2 (espaço pessoal + família, casa ativa, seletor Tudo/Meu/Família) a fazer.

## 18. Presente oculto: esconder um lançamento da Família por um tempo (feat/ocultar-*, em-processamento, importacao-oculta)
Detalhe e decisões: `docs/passagem-presente-oculto.md`.
- **O que é:** esconder UM lançamento (gasto ou entrada) da **Família** de um ou mais membros, ou da casa toda (todos menos quem marcou), até uma data (de amanhã a 1 ano; reaparece às 00:00 de Brasília, sozinho). Em "Meu" não existe (só a própria pessoa vê). Não vale para pagamento de fatura nem dinheiro entre contas suas.
- **Quem marcou** continua vendo a linha normal, com o selo "Oculta até dd/mm" (ícone de olho cortado; sem nomes) nas telas Extrato, Cartão, Categoria, Renda, Para revisar e na folha de categoria. Pode mudar data e membros, mostrar agora ou desmarcar (folha `OcultarLancamento`, link "Ocultar por um tempo" em `EditorCategoria` e `DividirLancamento`).
- **Quem não pode ver** não vê o lançamento: vê uma **linha reservada** com hora, texto neutro fixo por compra ("Sincronizando…", "Processando"…, `textoNeutro(id)`) e valor, sem clique nem ícone. Ela soma no "Gastou"/"Entrou" e no saldo (inclusive de conta manual).
- **Fatia "Em processamento"** (`GRUPO_EM_PROCESSAMENTO`, `ehEmProcessamento`): a reservada cai nela, nos gastos (aba Mês, Cartão, Previsão) e nas entradas (card "De onde veio o dinheiro"). Vem **sempre por último, em cinza, sem link**. Fica **fora** de Orçamentos e Saúde (sem média nem teto), da média da previsão (parcelas e "já comprado" continuam valendo), de "Para revisar" e das contagens por categoria. O nome é reservado: `validarGrupo` recusa "Em processamento" como categoria.
- **Bloqueios** (app e servidor, mensagem única "Compra oculta: mostre-a antes."): compra oculta não entra em projeto nem tag e não aceita "vale para todas com esse nome"; dividir vale só para aquela compra e as partes ficam ocultas. Toda ação nova que ligue uma compra a tag, projeto ou regra por nome deve chamar `recusarSeOculta` (`services/ocultas.ts`).
- **Importação de extrato:** `importacao-repo.existentes` soma às movimentações visíveis as **escondidas de quem importa** (função `lancamentos_reservados`, só as da conta do arquivo; entram por valor e dia). A linha do arquivo que bate conta como "já existia" (a tela só mostra "N já existiam"), então não nasce cópia visível. Quem marcou já enxerga a linha, e a duplicidade funciona como sempre.
- **Nome da pessoa:** tabela `perfis_pessoa` (`nome` + `preferencias`); "Antes de começar" no primeiro acesso, sem como pular; "Meu perfil" (antes "Meu nome") em Configurações > Ajustes: nome e aniversário (ver Datas da família). `membros_da_casa(p_casa)` alimenta as opções da folha de ocultar.
- **Peças:** `lib/financas/{reservada,ocultar}.ts`, `services/{ocultacoes,ocultacoes-repo,ocultas,perfil}.ts`, `components/{OcultarLancamento,SeloOculta,LinhaCategoria}.tsx`, migrations `20261203230000_presente_oculto.sql` e `20261204000000_perfis_pessoa.sql`.
- **Decisão futura:** 2º fator dos perfis dos filhos (o banco só mostra a casa a quem entrou com aal2).

## 21. Contas a pagar (feat/contas-a-pagar, PRs 1 a 6)
Aba **Pagar** na barra (`/contas/pagar`): o que vence no mês escolhido, as atrasadas de meses anteriores (até 12 para trás) e as faturas dos cartões. Desenho e decisões do Célio em `passagem-contas-a-pagar.md`.
- **Banco:** `contas_a_pagar` (casa, nome, categoria obrigatória, subcategoria, `recorrencia` mensal|anual|avulsa, dia/mês/data, `valor_estimado`, `inicio` e `fim` em AAAA-MM) e `pagamentos_conta` (PK conta + competência; `valor_real`, `pago_em`, `forma` banco|dinheiro, `transacao_id` do gasto manual). RLS só de leitura para membro com 2º fator; escrita pelo servidor. Migration `20261204120000_contas_a_pagar.sql`; teste `supabase/tests/rls_contas_a_pagar.sql`. Sem as tabelas, a tela abre vazia.
- **Regras (`lib/financas/contas-a-pagar.ts`):** `ocorreEm`, `vencimentoNoMes` (dia 29–31 em mês curto = último dia), `situacaoDa` (paga, atrasada, hoje, em breve ≤ 3 dias, a vencer), `ocorrenciasDoMes`, `atrasadasAntes`, `resumirContas` (falta = estimado das não pagas; pago = valor real), `linhaDeFatura`, validações. Conta nova começa no mês de hoje; avulsa pode ser de mês passado.
- **Fatura do cartão:** só leitura. Vem de `faturaDoCartao`/`valorDaFatura` (paga = pagamento na conta conectada ou marca na tela do cartão); toque abre o cartão. Só até a fatura aberta, e cartão sem valor não entra. Fatura fechada vencida de mês anterior só aparece ao voltar ao mês dela (não entra em "Atrasadas").
- **Marcar paga** (`services/contas-a-pagar.ts`): "Pago pelo banco" só marca (o extrato é a verdade); "Pago em dinheiro ou fora do banco" marca e **cria o gasto manual** (conta manual escolhida ou a primeira; se não há, cria "Dinheiro"), com a categoria e subcategoria da conta. Valor em branco vale o estimado. Se gravar o pagamento falha, o gasto criado é desfeito. **Desmarcar** apaga também o gasto em dinheiro que o Lev criou.
- **Editar:** nome, categoria e valor estimado (afeta só os meses ainda não pagos; os pagos guardam o valor real). **Encerrar a partir de um mês** (`fim` = mês anterior; avulsa não encerra) e **excluir** (apaga a conta e o histórico; gastos já lançados ficam).
- **Espaços:** criar pergunta "Em qual espaço?" em "Tudo"; marcar, editar, encerrar e excluir exigem Meu ou Família (`editando`).
- **Valor do mês (28/12, plano em [`passagem-contas-valor-do-mes.md`](passagem-contas-valor-do-mes.md)):** em "Opções", **Valor de <mês>** muda só o valor esperado daquele mês (ex.: a fatura chegou), sem mexer no estimado; **Voltar ao estimado** desfaz. Só mensal ou anual, mês ainda não pago, até 12 meses à frente. Tabela `contas_a_pagar_valores` (PK conta + mês; migration `20261228170000_contas_valor_do_mes`, teste `supabase/tests/rls_contas_a_pagar_valores.sql`). A ocorrência traz `valorEstimado` (o do mês), `valorDaConta` e `ajustadoNoMes`; somas, avisos, extrato, tela inicial e leituras do Muse e do Claude usam o valor do mês. Sem a tabela, tudo vale o estimado.
- **Peças:** `services/{contas-a-pagar,contas-a-pagar-repo}.ts`, `hooks/useContasAPagar.ts`, `components/{ContasAPagar,PainelContasAPagar,ListaContasAPagar,FolhaPagarConta,FolhaGerirConta,FormContaAPagar}.tsx`, ações `*ContaAPagarAcao`/`*ContaPagaAcao`. `ManualRepo.salvarRegraTransacao` passou a aceitar a subcategoria.
- **Avisos (PR 2):** `avisosDeContas` (`lib/financas/contas-a-pagar.ts`) conta as contas cadastradas atrasadas, que vencem hoje ou em até 3 dias (olha o mês de hoje, o seguinte e as atrasadas de antes). Com pelo menos uma, a aba **Pagar** ganha o ponto (`BarraAbasContas`, cada marca com a própria proteção: se uma consulta falha, a outra aba ainda recebe o ponto) e a tela inicial ganha o bloco **Falta pagar** (valor pelo estimado, vermelho e "· N atrasadas" quando há atrasada; só aparece com conta cadastrada). A fatura do cartão não entra nesse aviso (já tem o ponto na aba Cartão).
- **Casar com o extrato (PR 3):** `lib/financas/contas-a-pagar-extrato.ts`. Entram só saídas de conta corrente vindas do banco ou do extrato importado (gasto de verdade; fora cartão, manual, escondida, dividida, pagamento de fatura e dinheiro entre contas). **"Parece paga":** conta ainda não paga com saída de valor até 10% do estimado e até 5 dias do vencimento (a mais próxima em valor e depois em dia; cada saída serve a uma conta só). **"Parece o mesmo pagamento":** conta paga em dinheiro e saída de valor exato até 5 dias do dia do pagamento. As duplicidades levam a saída antes das sugestões. O aviso aparece embaixo da linha da conta (`AvisoCorrespondencia`); nada muda sem o toque.
  - **Confirmar** liga a conta à saída: pagamento `banco`, com o valor real e o dia da própria saída (`confirmarPagamentoExtrato`). **Não é essa / São dois** guarda a recusa em `sugestoes_recusadas` (conta + mês + saída) e o Lev não pergunta de novo (`recusarSugestao`). **É o mesmo** troca o pagamento em dinheiro pelo do extrato e apaga o gasto manual que o Lev tinha criado (`resolverDuplicidade`; se o gasto não puder ser apagado, o pagamento já fica no extrato e a pessoa apaga pela lista de lançamentos). Uma saída já ligada a um pagamento nunca é sugerida de novo; o servidor confere de novo (saída visível, de conta corrente, não manual, ainda livre).
  - **Banco:** migration `20261204140000_sugestoes_recusadas.sql` e teste `supabase/tests/rls_sugestoes_recusadas.sql`. Sem a tabela, a leitura devolve "nenhuma recusa" e só o "Não é essa" falha, com mensagem amigável.
- **Aviso no celular (PR 4, `feat/contas-a-pagar-push`):** Web Push, só para Android (decisão do Célio; iPhone exigiria instalar o Lev na Tela de Início).
  - **Quando:** todo dia às **8h de Brasília** (`vercel.json`, `0 11 * * *` em UTC), rota `/api/cron/avisar-contas` (protegida por `CRON_SECRET`, como as outras). Avisa **no dia do vencimento**, **na véspera** e **todo dia enquanto estiver atrasada e sem pagamento**. Conta paga nunca avisa; a fatura do cartão fica de fora (já tem o ponto na aba Cartão).
  - **Texto:** um aviso por pessoa, **só com o nome das contas, nunca valor**: `Atrasada: Aluguel · Vencem hoje: Água, Luz · Vence amanhã: Internet` (até 3 nomes por grupo, depois "e mais N"). Tocar abre `/contas/pagar`. A tag é fixa, então um aviso novo substitui o anterior.
  - **Quem recebe:** os membros da **casa da conta**. Conta da Família avisa os dois; conta do Meu avisa só o dono. Quem não ligou o aviso não recebe.
  - **Ligar e desligar:** cartão "Avisos no celular" no pé da aba Pagar (`AvisoNoCelular`, hook `useAvisoNoCelular`). Cada celular liga o seu: pede a permissão, assina no navegador e guarda no servidor (`ligarAvisoAcao`/`desligarAvisoAcao`, só mexem nas assinaturas da própria pessoa). O cartão **some** em navegador sem suporte ou se a chave pública não está configurada. Permissão negada mostra como liberar.
  - **Regras puras:** `lib/financas/contas-a-pagar-push.ts` (`itensDeAviso`, `montarAviso`, `itensDaPessoa`). **Envio:** `services/push.ts` (`enviarAvisosDeContas`; uma assinatura que falha não impede as outras; 404/410 = celular desinstalou, a assinatura é removida), `services/push-envio.ts` (`web-push`, validade de 6 h: lembrete atrasado não serve), `services/push-repo.ts` (cliente de serviço). **Celular:** `public/sw.js` (só `push` e `notificationclick`, abre apenas caminhos do próprio site; liberado do login no `proxy.ts`).
  - **Banco:** migration `20261204160000_assinaturas_push.sql` e teste `supabase/tests/rls_assinaturas_push.sql` (esperado: `membro_le=negada anon_le=negada membro_escreve=negada`). A tabela **não tem nenhuma permissão para o navegador**: endereço e chaves do celular só o servidor lê. Sem a tabela o cron não falha (lê "nenhuma assinatura").
  - **Segredos (nunca no chat nem no código):** gerar o par de chaves no computador do Célio com `node scripts/gerar-chaves-push.mjs` e cadastrar na Vercel `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` (mailto:). Sem elas o cron responde 500 e o cartão não aparece.
  - **Limites assumidos:** o horário (8h) é um só para todos; não há ajuste por conta ou por pessoa; sem valor no aviso. Um navegador tem uma assinatura só: se outra pessoa entrar no mesmo navegador e ligar, o aviso passa a ser dela.
- **Avisos de compromissos no celular (13/12, PRs 1 a 3 mescladas; plano em [`passagem-avisos-compromissos.md`](passagem-avisos-compromissos.md)):** o mesmo Web Push das contas, agora também para o Quadro da Família.
  - **Quando:** "1 hora antes" e **véspera às 20h** (cron `/api/cron/avisar-compromissos`, a cada 5 minutos; a véspera vale das 20h às 22h, para o caso de o cron falhar às 20h) e **resumo das 8h**, que junta compromissos e contas num aviso só (o cron de contas lê os compromissos do dia). A véspera só avisa compromisso até as 10h do dia seguinte; "1 hora antes" não sai para quem começa entre 8h e 9h (só o resumo); compromisso de dia todo só entra na véspera e no resumo.
  - **Quem recebe:** convidados que não responderam "Não vou", ainda membros da casa. Filho recebe se ligou o aviso no próprio celular; o tablet nunca recebe.
  - **Texto:** só título e hora ("19h", "19h30"); nunca custo previsto, valor, local ou recado. Mostra 3 itens e "e mais N".
  - **Chaves por pessoa** (`avisos_preferencias`; sem linha = tudo ligado; a quarta chave, **Casa e família**, está logo abaixo): **Contas a pagar** (contas no aviso das 8h), **Compromissos** ("1 hora antes" e véspera) e **Resumo da manhã** (compromissos no aviso das 8h). Ficam no cartão "Avisos no celular" (aba Pagar) e em Configurações › Avisos no celular (`/contas/configuracoes/avisos`). Filho não vê "Contas a pagar"; o tablet não tem chaves. O servidor recusa gravar "contas" para filho e qualquer gravação do tablet. O botão Ligar/Desligar continua por celular.
  - **Não repete:** `avisos_compromissos_enviados` guarda a chave de cada aviso (`uma_hora:<id>:<dia>`, `resumo:<dia>`, `vespera:<dia>`); o serviço reserva a chave antes de enviar. Sem a tabela, não avisa. Faxina: apaga envios com mais de 7 dias, na primeira rodada depois das 3h.
  - **Código:** regras puras em `lib/quadro/avisos-compromissos.ts`; envio em `services/avisos-compromissos.ts` (+ `-repo.ts`) e `services/push.ts`; preferências em `services/avisos-preferencias.ts` (+ `-repo.ts`), `hooks/usePreferenciasDeAviso.ts`, `components/ChavesDeAviso.tsx`, `components/AvisosNoCelularServidor.tsx`.
  - **Banco:** migration `20261213150000_avisos_compromissos` (aplicada na homologação em 13/12) e teste `supabase/tests/rls_avisos_compromissos.sql`.
  - **Fora desta entrega:** "mudou o horário" (hoje um compromisso editado já avisa no horário novo), "adiar aviso" e "marcar conta como paga pelo aviso". **Falta o teste real no celular do Célio.**
- **Mostrar valores nos avisos (13/12, PR 1 de [`passagem-avisos-cartao-orcamento.md`](passagem-avisos-cartao-orcamento.md)):** chave por pessoa `avisos_preferencias.mostrar_valores` (padrão ligada; só adulto vê a chave). Com ela ligada, o aviso das contas mostra o valor estimado ("Vence hoje: Luz R$ 120,00"). Filho e tablet nunca recebem valor, e sem as preferências lidas o aviso sai sem valor. A coluna `cartao` entra na mesma migration (`20261213180000_avisos_cartao_valores`, **aplicada na homologação em 13/12**) e vale desde a PR 2.
- **Avisos de cartão e fatura (13/12, PR 2 de [`passagem-avisos-cartao-orcamento.md`](passagem-avisos-cartao-orcamento.md)):** chave **Cartão e fatura** (`avisos_preferencias.cartao`; só adulto vê). No cron das 8h (`/api/cron/avisar-contas`): **fatura vence amanhã e hoje** e **fatura fechou sem total** saem em aviso próprio (fora do resumo; o de "fechou" só no dia do fechamento, uma vez); **limite do cartão em 80%** e **fatura que não confere** entram no resumo, uma vez por fatura; **conferência pendente** entra no resumo só quando o total aumenta em relação ao último aviso. Regras puras em `lib/financas/avisos-cartao.ts`, orquestração em `services/avisos-cartao.ts` e leitura por casa em `services/avisos-cartao-repo.ts` (cliente de serviço embrulhado no filtro de espaço). Recebem os adultos da casa (Família os dois; Meu só o dono); valor só com "Mostrar valores". As chaves `cartao:*` de `avisos_compromissos_enviados` ficam guardadas 120 dias (as outras, 7).
- **Avisos da casa e da família no celular (13/12, plano em [`passagem-avisos-casa-familia.md`](passagem-avisos-casa-familia.md)):** quarta chave **Casa e família** (`avisos_preferencias.casa`, migration `20261213160000_avisos_casa` aplicada na homologação em 13/12). Adulto e filho veem a chave; o tablet não.
  - **Na hora:** convite novo (também para quem é acrescentado na edição), tarefa e lembrete passados para a pessoa por outra pessoa, e os pedidos de permissão de filho (que já avisavam). Quem criou para si não é avisado. Texto: só título e data/hora. Compromisso criado pelo Muse **avisa os convidados na hora** quando o dono confirma o pedido (menos o próprio dono; mesmo texto do convite). Lista de compras não avisa.
  - **Lembrete com hora, na hora marcada (PR 3):** o cron de 5 minutos (`/api/cron/avisar-compromissos`) avisa o responsável quando a hora chega ("Lembrete: Uniforme, 7h30") e **continua no resumo das 8h**. Sai até 30 minutos depois da hora (se o cron atrasar); depois disso não sai mais. Só vale com "Casa e família" ligada; desligar só o resumo ou só os compromissos não corta. Não repete (chave `lembrete:<id>:<dia>` na tabela de envios que já existe, sem migration); lembrete que repete avisa de novo a cada vez. Já feito, sem hora e tablet não entram.
  - **No resumo das 8h:** tarefas com prazo hoje, lembretes do dia e a contagem de atrasados entram no mesmo aviso ("Hoje: … · Tarefas: … · Lembretes: … · 2 em atraso · Vence hoje: …"). Só para quem mantém ligadas "Casa e família" **e** "Resumo da manhã"; só o responsável que ainda é adulto ou filho da mesma casa.
  - **Código:** textos em `lib/quadro/avisos.ts`; regra do resumo em `lib/quadro/avisos-casa.ts`; filtro pela chave em `services/quadro-avisos.ts` (`comChaveDeCasa`) e `quadro-avisos-repo.ts` (`quemDesligouACasa`); leitura do cron em `services/avisos-casa.ts` e `avisos-casa-repo.ts`; lembrete na hora em `lib/quadro/avisos-lembretes.ts` e `services/avisos-lembretes.ts`; aviso do Muse em `services/muse-decisoes.ts` (`confirmarPedidoDoMuse` ganhou o parâmetro `avisar`) e `app/seguranca/muse/pedidos-acoes.ts`.
- **Vincular com o extrato pela categoria (PR 5, `feat/contas-a-pagar-vinculo`):** sem migration (reaproveita `pagamentos_conta.transacao_id`).
  - **Sugestão ampliada** (`lib/financas/contas-a-pagar-extrato.ts`): quando a saída é da **mesma categoria** da conta, "Parece paga" aceita até **10 dias** do vencimento e valor até **50%** do estimado (conta com subcategoria: grupo e sub iguais). Conta **sem subcategoria**: vale só o grupo e a folga é **30%**. Sem categoria igual, continua a regra de sempre (10% e 5 dias). Entre as que servem, a de mesma categoria vem primeiro. Continua só sugerindo, e recusa, saída já ligada e conta já paga seguem valendo. A comparação ignora maiúsculas e espaços. A saída (`SaidaDoExtrato`) agora traz `grupo` e `sub` já com as regras da pessoa.
  - **Vincular a um lançamento** (conta aberta) e **Vincular ao extrato** (conta já paga pelo banco, sem ligação): botão em "Opções" da conta. Abre `FolhaVincularConta` com até **15 saídas** (45 dias da data de referência: o dia do pagamento, ou o vencimento), as de mesma categoria primeiro, com a marca "Mesma categoria" ou "Mesmo grupo". Escolher só marca a linha; nada muda até o toque em **Vincular**.
  - **Efeito** (`vincularAoExtrato` em `services/contas-a-pagar.ts`): conta aberta vira **paga pelo banco** com o valor e o dia da saída; conta já paga pelo banco passa a ter o **valor real e o dia da saída** (`trocarPorExtrato`). **Conta paga em dinheiro não vincula à mão** (o gasto manual já existe; o aviso "Parece o mesmo pagamento" cuida disso). Recusa saída já ligada a outro pagamento, conta de outra casa e mês em que a conta não vence. Ação `vincularAoExtratoAcao` (só em Meu ou Família, como as outras que editam).
  - **Peças:** `candidatasParaVincular`, `categoriaCombina`, `components/FolhaVincularConta.tsx`, `useVincularConta` em `hooks/useContasAPagar.ts`; o loader (`ContasAPagar.tsx`) monta as candidatas por conta e mês, só para contas abertas ou pagas pelo banco sem ligação.
  - **Limites assumidos:** não há marca "Conta: Luz" na linha do extrato (a pessoa não pediu); desvincular é desmarcar a conta como paga; a lista só olha as saídas lidas para o casamento (3 meses antes do mês aberto).

- **"É uma conta a pagar?" no extrato (PR 6, `feat/contas-a-pagar-da-saida`):** migration `20261206090000_contas_a_pagar_da_saida` (aplicada): `contas_a_pagar.no_cartao boolean` e `transacao_origem_id` (índice único parcial: um lançamento gera no máximo uma conta).
  - **Onde:** botão em saídas da conta corrente (`PainelExtrato`), compras do cartão sem parcela e não ocultas (`PainelCartao`) e gastos manuais (`ListaLancamentos`). Não aparece em entrada, dinheiro entre contas, escondida, oculta, dividida nem em lançamento já ligado a uma conta.
  - **Modos** (`lib/financas/contas-a-pagar-da-saida.ts`, `modoDaConta`): lançamento do **mês atual** → conta já **paga** (banco ou dinheiro, ligada ao lançamento; recorrência mensal/anual/avulsa); de **mês anterior** → só **modelo** (começa no mês atual, sem pagamento; sem avulsa); **cartão** → **"No cartão"** (lembrete na lista, fora de "Falta pagar", "Já pago", avisos e sugestões).
  - **Vincular:** se há conta aberta parecida (até 3, só saída de conta corrente do mesmo mês), a folha oferece "Vincular à conta X" (`vincularAoExtrato`).
  - **Servidor** (`criarContaDaSaida`): valida espaço/casa, lançamento já ligado ou já origem de outra conta; se gravar o pagamento falha, a conta criada é desfeita. `desmarcarContaPaga` só apaga o gasto manual quando a forma foi dinheiro.
  - **Peças:** `components/MarcarContaAPagar.tsx`, `hooks/useContaDaSaida.ts`, `criarContaDaSaidaAcao`, `lancamentoDaSaida`/`origemJaUsada` no repo; leitura tolera banco sem as colunas novas (erro 42703). Teste de banco: `supabase/tests/rls_contas_a_pagar_da_saida.sql`.

## 22. Cofre de senhas: Meu e Família (PR 1 feat/cofre-pessoal, PR 2 feat/cofre-familia)
Rota `/cofre`. Senhas e notas seguras, cifradas NO APARELHO (zero-knowledge): o servidor só guarda texto cifrado (inclusive o nome do site).
- **Chaves:** senha-mestra própria (Argon2id, `hash-wasm`) + chave de recuperação (52 letras, mostrada uma vez). Uma chave do cofre (VK) aleatória fica embrulhada pelas duas; cada item é cifrado com a VK (AES-GCM, AAD com casa e id).
- **Sessão:** a VK vive só na memória da página (não extraível). Trava sozinha após 5 min sem uso (`useAutoBloqueio`) ou ao voltar do segundo plano.
- **Copiar:** sem preenchimento automático; a área de transferência é limpa em 30 s (`useCopiar`).
- **Lixeira:** apagar manda para a lixeira; "excluir para sempre" só de itens já na lixeira. Histórico das últimas 5 senhas dentro do bloco cifrado.
- **Banco:** `cofre_perfis` e `cofre_itens` (RLS; leitura só com 2º fator; escrita só pelo servidor após conferir a casa). Migration `cofre_pessoal` aplicada em homologação. Teste: `supabase/tests/rls_cofre.sql`.
- **Camadas:** `lib/cofre/*` (cripto, recuperação, gerador, força, busca, tipos, cabeçalhos/CSP) → `services/cofre*.ts` → `app/cofre/acoes*.ts` → `hooks/useCofre*` → `components/*Cofre*`.
- **CSP** só em `/cofre` (produção): sem script nem conexão de fora; `wasm-unsafe-eval` para o Argon2id.
- **Onde mexer:** regras de senha/gerador em `lib/cofre/`; telas em `components/PainelCofre.tsx`.
- **Família (PR 2, opcional):** cada senha é Meu ou Família, por escolha da pessoa; o cofre da Família só existe se alguém ativar. Uma chave da família (CK, AES-256) cifra os itens da casa de família; cada adulto liberado guarda um envelope da CK (`cofre_chave_casa`), cifrado por ECDH P-256 entre o par de chaves de quem libera e o de quem recebe (HKDF + AES-GCM, AAD com casa e destinatário). Sem envelope, a pessoa não abre nada da Família, mesmo sendo membro da casa (filhos ficam de fora).
  - **Ativar:** quem ativa gera a CK no aparelho e envelopa para si (uma por casa, índice único). **Liberar:** quem já tem a chave abre o envelope, reenvelopa para a pessoa e só envia depois de confirmar que o **código de 4 palavras** (resumo da chave pública, 48 bits, `lib/cofre/codigo.ts`) é igual ao da tela dela. O servidor confere que a chave pública vista pelo aparelho é a gravada.
  - **Saída:** o gatilho `cofre_ao_sair_da_casa` apaga o envelope de quem saiu e cria `cofre_avisos_saida` (só se a pessoa tinha a chave); os outros veem a faixa "troque as senhas importantes" até dispensar (`cofre_dispensar_aviso`). Não gira a chave (decisão): quem saiu continua com o que já copiou antes.
  - **Espaço:** seletor Tudo/Meu/Família filtra a lista (`CofreDaPessoa`); item novo usa o espaço do seletor e, em Tudo, a folha "Em qual espaço?" (`criandoEm`, em `lib/espaco/com-espaco.ts`) pergunta ANTES de cifrar; alterar/apagar em Tudo é recusado (`editando`). O servidor confere em toda gravação que a casa é da pessoa e, na família, que ela tem a chave.
  - **Banco:** migration `cofre_familia` (`cofre_chave_casa`, `cofre_avisos_saida`, funções `cofre_membros` e `cofre_dispensar_aviso`, gatilhos de conferência e de saída). Teste: `supabase/tests/rls_cofre_familia.sql`. Exceção nomeada do `delete from` em `tests/migrations.test.ts`.
  - **Telas:** `FamiliaCofre` (em Segurança: ativar, quem tem acesso, liberar), `FaixasCofre` (avisos e pessoas aguardando), `CodigoConferencia`.
  - **Limite conhecido:** o código confere a chave de QUEM RECEBE. Quem recebe não confere a de quem liberou (um servidor malicioso poderia forjar um envelope na hora do primeiro contato). Evolução possível: mostrar também o código de quem liberou.
- **Depois:** mover item entre Meu e Família, girar a chave da família, checar senha vazada (HIBP).


## 21. Tela inicial dinâmica
A home tem no topo a faixa de urgência (atrasado, hoje e o que pede resposta; fixa, só aparece quando há algo) e, abaixo, blocos que cada pessoa organiza (inclusive "Próximos dias"). As ferramentas ficam só no ☰. A tela é feita de blocos que cada pessoa liga, desliga e move (☰ > Personalizar tela inicial); a organização fica em `perfis_pessoa.preferencias`. Detalhes e suposições em `docs/passagem-home-atencao.md`.

## 23. Textos legais: Política de Privacidade e Termos de Uso (LGPD, PR 1 feat/lgpd-politica-e-termos)
Plano da frente em [`passagem-lgpd.md`](passagem-lgpd.md); o que o Lev guarda de quem, em [`lgpd-inventario.md`](lgpd-inventario.md). Rascunho para revisão de advogado: enquanto `REVISADO_POR_ADVOGADO` for `false`, as páginas mostram esse aviso.

| Camada | Arquivos |
|---|---|
| Rotas (públicas) | `app/privacidade/page.tsx`, `app/termos/page.tsx` (estáticas, sem login) |
| Desenho | `components/DocumentoLegal.tsx` (título, versão e data, aviso de revisão, seções com âncora, link para o outro documento) |
| Textos (só dados) | `lib/legal/politica-privacidade.ts` (`montarPolitica`), `lib/legal/termos-de-uso.ts` (`montarTermos`), `lib/legal/tipos.ts` |
| Versão e controlador | `lib/legal/versoes.ts` (`VERSAO_DOCUMENTOS`, `DATA_ATUALIZACAO`, `REVISADO_POR_ADVOGADO`), `lib/legal/controlador.ts` (`CONTROLADOR`, `fraseDoCanal`, `nomeDoControlador`) |
| Acesso | `lib/auth/rotas.ts`: `/privacidade` e `/termos` abrem em **qualquer estágio do login**, inclusive sem conta (só os dois caminhos exatos) |
| Links | login (`app/entrar/page.tsx`: "Ao entrar, você concorda...") e Configurações › Privacidade (`lib/configuracoes.ts`, ícones `privacidade` e `termos`) |
| Testes | `lib/legal/legal.test.ts`, `components/DocumentoLegal.test.tsx`, `app/privacidade/page.test.tsx`, `app/termos/page.test.tsx`, `lib/auth/rotas.test.ts`, `components/PainelConfiguracoes.test.tsx` |

Regras:
- **Mudou o texto:** aumentar `VERSAO_DOCUMENTOS` e `DATA_ATUALIZACAO` (a tela de aceite do PR 2 pede novo aceite pela versão). Depois da revisão do advogado, passar `REVISADO_POR_ADVOGADO` para `true`.
- **E-mail do canal de privacidade:** preencher `emailPrivacidade` em `lib/legal/controlador.ts`. Enquanto estiver nulo, os textos dizem que o e-mail será publicado antes do lançamento (não inventam endereço).
- **CNPJ:** preencher `razaoSocial` e `cnpj`; os textos passam a mostrar a empresa.
- O texto só afirma o que o Lev faz. Trechos que dependem de PR futuro (carência de 30 dias na exclusão, registro do consentimento do responsável) estão no texto como o comportamento de lançamento: **não publicar para o público antes dos PRs 2 e 4**.
- Sem migration.

## 24. Aceite dos textos legais (LGPD, PR 2a feat/lgpd-consentimento)
Plano em [`passagem-lgpd.md`](passagem-lgpd.md). A pessoa aceita a versão atual dos Termos e da Política (`VERSAO_DOCUMENTOS`); o filho (menor) é aceito pelo adulto responsável. O consentimento do Open Finance é o PR 2b.

| Camada | Arquivos |
|---|---|
| Banco | migration `20261205100000_lgpd_consentimentos.sql`: tabela `consentimentos` (titular, tipo, versão, origem, responsável, datas). RLS ligado e **sem política**: só o servidor (chave de serviço) lê e grava. Teste: `supabase/tests/rls_consentimentos.sql` |
| Regras puras | `lib/legal/aceite.ts` (`MARCA_DO_ACEITE`, `aceiteEmDia`, `precisaAceitar`, `marcouAceite`, mensagens) |
| Serviço | `services/aceite.ts` (`lerSituacaoDoAceite`, `aceitarTextos`) e `services/aceite-repo.ts` (banco, marca na conta) |
| Cadastros | `services/familia-convite.ts` (adulto convidado: exige a caixa e registra o aceite; se falhar, desfaz o login) e `services/familia-filho.ts` (responsável confirma a caixa; registra quem aceitou pelo filho; se falhar, apaga o login) |
| Tela | `app/aceite/page.tsx`, `app/aceite/acoes.ts`, `components/AceiteDosTextos.tsx`, `hooks/useAceiteDosTextos.ts`; caixas em `AceitarConvite` e `FilhosDaFamilia` |
| Barreira | `lib/auth/rotas.ts` (`precisaAceitar` leva a `/aceite` depois do segundo fator) e `lib/supabase/proxy.ts` (lê a marca da conta, sem ir ao banco) |

Como funciona:
- **A tabela é a prova; a marca na conta é um atalho.** O servidor grava a linha em `consentimentos` e SÓ DEPOIS a marca `aceite_versao` no `app_metadata` (que só a chave de serviço altera). O proxy compara a marca com `VERSAO_DOCUMENTOS` sem consultar o banco.
- **Mudou a versão:** todos voltam à tela de aceite no próximo acesso. O adulto que gere a família vê uma caixa extra para aceitar pelos filhos pendentes (o servidor lê quem está pendente; a tela só diz sim ou não). Filho sem aceite em dia vê a explicação e o Sair.
- **Tablet (papel quadro)** não passa pelo aceite.
- **Quem já existe** (sem marca) vê a tela de aceite uma vez, depois do segundo fator.
- **Apagar a conta (PR 4):** `user_id` e `responsavel_id` são `on delete set null`; a linha fica sem identificar ninguém como prova do aceite. O prazo de guarda entra na retenção (PR 6).
- Antes de mesclar: a migration precisa estar aplicada no banco, senão a tela de aceite falha ao gravar.

## 25. Consentimento do Open Finance (LGPD, PR 2b feat/lgpd-open-finance)
Plano em [`passagem-lgpd.md`](passagem-lgpd.md). Cada banco conectado (Meu Pluggy) passa a ter a autorização de quem o conectou. **Retirar a autorização pausa a leitura**; o que já foi lido continua (o destino desses dados é decisão da exclusão de conta, PR 4).

| Camada | Arquivos |
|---|---|
| Banco | migration `20261205200000_lgpd_open_finance.sql`: `consentimentos` aceita o tipo `open_finance`, a origem `conexao_bancaria` e a coluna `conexao_id`; índices únicos (um vigente por pessoa e conexão); `conexoes_bancarias.leitura_pausada_em` (nula = lendo). Teste: `supabase/tests/rls_open_finance.sql` |
| Regras puras | `lib/legal/open-finance.ts` (textos, `semPausadas`, rótulos), `lib/financas/conexoes.ts` (estado `pausada` e `consentimento` por conexão) |
| Serviço | `services/consentimento-bancario.ts` (+`-repo.ts`): `registrarConsentimentoDaConexao`, `retirarConsentimentoDaConexao`; `services/item-manual.ts` (`guardarItemId` exige a caixa e registra o consentimento; conexão nova sem consentimento é removida antes de qualquer leitura) |
| Leitura do Pluggy | `services/banco-repo.ts` (`listarPausadas`), `services/sincronizar-tudo.ts` e `app/api/cron/sincronizar-pendentes/route.ts` pulam as pausadas, inclusive as que vêm das variáveis da Vercel |
| Tela | `FormItemId` (caixa ao guardar o Item ID), `ConsentimentoDaConexao` (registrar, retirar, voltar a ler) dentro de `ListaConexoes`; ações `registrarConsentimentoBancoAcao` e `retirarConsentimentoBancoAcao` |

Regras:
- **Quem pode:** qualquer adulto da casa (a conexão é da família) registra ou retira; o servidor confere login, casa e que a conexão é dela.
- **Conexões que já existiam** ficam lendo e mostram "Sem autorização registrada" com o botão de registrar. Nada é pausado sem a pessoa pedir.
- **Retirar** pausa primeiro e só depois revoga o consentimento. Para voltar a ler: autorizar de novo.
- **Limite conhecido:** retirar não apaga o Item no Pluggy nem os dados já lidos no Lev. O Item continua existindo no painel do Pluggy até a pessoa removê-lo lá ou até a exclusão de conta (PR 4).
- Antes de mesclar: a migration precisa estar aplicada (a tela de bancos lê `leitura_pausada_em`).


## 26. Meus dados: ver e exportar (LGPD, PR 3 feat/lgpd-meus-dados)
- **Tela** `/meus-dados` (Configurações › Privacidade): resumo por assunto do que o Lev guarda e o botão "Baixar meus dados". **Download** em `GET /api/meus-dados` (JSON, `Cache-Control: no-store`). Sem migration.
- **Regras puras** em `lib/privacidade/exportacao.ts`: quais tabelas entram (`TABELAS_DO_MEU`, `TABELAS_DA_PESSOA_NA_FAMILIA`, `TABELAS_DA_CONTA`), a ordem de leitura de cada uma, as colunas omitidas e as exclusões com motivo (`FORA_DO_ARQUIVO`).
- **Serviço** `services/meus-dados.ts` (páginas de 1.000 linhas, trava de 500 páginas) e `meus-dados-repo.ts` (cliente de serviço; sempre o id da sessão ou a casa pessoal da pessoa).
- **O que sai:** conta; o Meu inteiro; na Família, só as linhas que apontam para a pessoa. **Nunca sai:** hashes de código, endereço e chaves do aviso no celular, `pluggy_item_id`, chaves do cofre.
- **Ao criar tabela com `casa_id`:** inclua em `TABELAS_DO_MEU` ou em `FORA_DO_ARQUIVO` (o teste de cobertura avisa).

## 27. Excluir minha conta (LGPD, PR 4 feat/lgpd-excluir-conta)
- **Tela** `/excluir-conta` (Configurações › Privacidade). Só adulto pede (filho e tablet veem o aviso). Mostra o que acontece, a escolha sobre os bancos da Família que a pessoa autorizou (manter ou desconectar), a caixa "entendi" e a palavra **EXCLUIR**.
- **Carência de 30 dias:** o pedido grava uma linha em `exclusoes_conta`, pausa a leitura dos bancos do Meu (e anota quais, para voltar a ler se a pessoa desistir) e marca a conta (`app_metadata.exclusao_agendada_em`). O proxy (`lib/auth/rotas.ts`) só abre `/excluir-conta`, `/meus-dados`, `/api/meus-dados` e os textos legais; vem antes do aceite. A mesma tela mostra os dias que faltam e o botão de desistir.
- **Execução** (cron diário `/api/cron/executar-exclusoes`, 06:30 UTC): `executarVencidas` → para cada pedido vencido: anota os itens do Pluggy, limpa o aceite do herdeiro, roda a função `excluir_conta_executar` (tudo ou nada), apaga o login (o Meu sai em cascata), remove os itens no Pluggy (falha fica anotada em `exclusoes_conta.itens_pluggy` para remoção manual) e conclui. Cada passo pode ser repetido.
- **Regras da função do banco:** outros adultos na Família → ela sai e, se era a única gestora, outro adulto recebe a permissão. **Último adulto → o filho cadastrado há mais tempo vira adulto e gestor** (o Lev não guarda idade; a ordem de cadastro é o que existe). Como é menor, o aceite do responsável é revogado, o filho aceita os textos por conta própria (a marca do aceite é limpa) e a leitura dos bancos da Família fica pausada, com as autorizações revogadas, até uma nova autorização. Sem filho, a Família é apagada. Cofre da Família: saem os itens criados por ela; se, sem ela, ninguém mais tem a chave, saem todos. Nome dela no registro e nos convites vira "Ex-membro".
- **Bancos que ela autorizou na Família:** "manter" (padrão) ou "desconectar" (pausa e revoga a autorização; o que já foi lido fica).
- **Banco:** migration `20261206100000_lgpd_exclusao_conta.sql` (tabela `exclusoes_conta`, RLS sem política; função só para a chave de serviço). Teste: `supabase/tests/exclusao_conta.sql` (12 conferências, termina com erro de propósito que desfaz tudo).
- **Pluggy:** `removerItem` no cliente (DELETE `/items/{id}`; 404 conta como feito).
- **Limites conhecidos:** o cofre não passa para o filho (só adulto guarda a chave); remover um filho da família não apaga a conta dele; "mais velho" é "cadastrado há mais tempo"; a prova do aceite fica sem titular (`set null`), prazo de guarda no PR 6.

## 28. Pedidos do titular (LGPD, PR 5 feat/lgpd-pedidos-titular)
- **Tela** `/titular` (Configurações › Privacidade › Pedidos sobre meus dados). Só adulto abre pedido; filho e tablet veem o aviso (o adulto responsável pede, "em nome de" um filho da própria família). Mostra o prazo (15 dias corridos, de `lib/legal/controlador.ts`), o canal de privacidade, o que se resolve na hora (Meus dados, excluir a conta, retirar a autorização de um banco: **não viram pedido**) e a lista dos pedidos com situação, prazo e resposta.
- **Tipos de pedido:** acesso (o que o arquivo de Meus dados não traz, como dados da Família), correção, anonimização ou bloqueio, portabilidade, com quem foi compartilhado, oposição e outro. Texto livre de até 2000 caracteres; no máximo 5 pedidos em aberto por pessoa.
- **Correção:** o nome e o aniversário continuam se corrigindo na hora em "Meu perfil"; o pedido de correção serve para o resto e cai na fila.
- **Fila do encarregado** `/titular/fila`: só a conta cujo id está na variável de ambiente `LEV_ENCARREGADO_USER_ID` (sem a variável, ninguém). Quem não é recebe "página não encontrada". Mostra nome e e-mail de quem pediu, o pedido e o prazo (destaque 3 dias antes e depois de vencido); **não age sozinha**. O Lev ainda não envia e-mail: a resposta aparece dentro de `/titular`.
- **Situações:** recebido → em andamento → atendido ou não foi possível atender. Resposta final exige texto, grava quem respondeu e quando, e **não muda depois**.
- **Anonimizar ou bloquear:** cai na fila e é feito à mão pelo encarregado (SQL em homologação, com teste e o "pode aplicar" dele); o PR não cria função de anonimização.
- **Carência de exclusão:** `/titular` abre mesmo com a conta suspensa (`lib/auth/rotas.ts`); a fila não.
- **Banco:** migration `20261207100000_lgpd_solicitacoes_titular.sql`: UMA tabela (`solicitacoes_titular`), RLS sem política, só a chave de serviço lê e grava, sem função e sem `delete`. `user_id`, `titular_id` e `respondida_por` são `on delete set null`. Teste de acesso: `supabase/tests/rls_solicitacoes_titular.sql` (termina com erro de propósito que desfaz tudo).
- **Camadas:** `lib/privacidade/solicitacoes.ts` (regras puras), `services/solicitacoes-titular.ts` + `solicitacoes-titular-repo.ts`, `app/titular/{page,acoes}`, `app/titular/fila/{page,acoes}`, `hooks/useSolicitarTitular.ts` e `useResponderTitular.ts`, `components/Titular*.tsx` e `FilaTitular*.tsx`.
- **Limites conhecidos:** `descricao` e `resposta` são texto livre e podem citar a pessoa; ao apagar a conta a linha fica sem o id, mas o texto continua até a limpeza do PR 6; o arquivo de Meus dados ainda não traz os pedidos da própria pessoa; a fila mostra os 200 pedidos mais recentes e busca o e-mail de cada pessoa uma a uma (serve para o MVP).

## 29. Retenção e incidente (LGPD, PR 6 feat/lgpd-retencao-incidente)
- **Cron diário** `/api/cron/executar-retencao` (07:00 UTC, `vercel.json`; mesma autenticação `CRON_SECRET`) chama a função do banco `retencao_executar(prazos, apagar)` e devolve só **contagens** por regra.
- **Modo contagem por padrão:** sem `LEV_RETENCAO_APAGAR=sim` na Vercel, o cron só **conta** o que apagaria (nada é apagado). Conferir as contagens e os logs do primeiro ciclo antes de liberar.
- **Prazos no código** (`lib/privacidade/retencao.ts`, `PRAZOS_DE_RETENCAO`): convites e códigos de tablet 90 dias; lixeira do cofre 30; tarefas conferidas 90; pedidos decididos do Quadro 365; texto livre de pedidos de contas excluídas 90; provas sem titular 1.826 dias (5 anos). A função recusa prazo menor que 1 dia ou ausente.
- **O que a função faz** (tudo ou nada, só `service_role`): apaga convites, códigos, itens da lixeira do cofre, tarefas conferidas e pedidos decididos vencidos; troca `descricao`/`resposta` de `solicitacoes_titular` sem titular por "[texto removido]"; apaga provas (exclusões concluídas, consentimentos e pedidos respondidos) sem titular com mais de 5 anos. Cada execução grava uma linha em `retencao_execucoes` (só contagens).
- **Banco:** migration `20261208100000_lgpd_retencao.sql` (tabela `retencao_execucoes`, RLS sem política; função só para a chave de serviço; exceção nomeada dos `delete` em `tests/migrations.test.ts`). Teste: `supabase/tests/retencao.sql` (termina com erro de propósito que desfaz tudo).
- **Camadas:** `lib/privacidade/retencao.ts`, `services/retencao.ts` + `retencao-repo.ts`, `app/api/cron/executar-retencao/route.ts`.
- **Plano de incidente:** `docs/plano-de-incidente.md` (prazos da ANPD, contenção, roteiro SQL "pausar todos os bancos", modelos de comunicação, registro por 5 anos). Campos do encarregado e do advogado ainda a preencher.
- **Mudar um prazo é mudar a política de privacidade:** o texto publicado e `VERSAO_DOCUMENTOS` não foram alterados neste PR (mudar a versão faz todos aceitarem de novo); a atualização vai junto da revisão do advogado.
- **Limites conhecidos:** o "texto removido" usa a data do pedido/resposta (o vínculo com a data da exclusão se perde quando o login é apagado); o cron e a função só foram exercitados com dados de teste (tabelas reais vazias).

## Datas da família (aniversários)
- **Cadastro:** aniversário de cada pessoa em "Meu perfil" (adulto); o adulto que gere a família informa o do filho em `/familia`; o aniversário de casamento fica em `/familia` (só adultos). Dia e mês obrigatórios, ano opcional. Tabelas: `perfis_pessoa.nasc_*`, `casa_datas`; leitura da família pela função `datas_da_familia` (ano só para adulto).
- **Aviso na home:** fonte `aniversario` na faixa e em "Próximos dias" (`itensDeAniversarios`): no dia, urgente para todos; 7 dias antes, só adulto, com o lembrete do presente. Ninguém vê o aviso do próprio aniversário; filho e tablet nunca veem o casamento. A fonte pode ser desligada em "Organizar a faixa".
- **Push:** cron `/api/cron/avisar-aniversarios`, todo dia às 8h05 de Brasília (`vercel.json`, `5 11 * * *`), protegido por `CRON_SECRET`. Mesmo avisador do Quadro (sem chaves VAPID, vira "sem aviso"). Texto só com o nome ("Hoje é aniversário de Gih."), sem idade. Filho só recebe se ligar o aviso no próprio celular.
- **Casamento aos 30 e 14 dias (13/12):** o push do aniversário de casamento também sai 30 e 14 dias antes (além dos 7 últimos dias e do dia), só para adultos (`avisarCasamento` em `lib/familia/datas.ts`). A home continua com o horizonte de 7 dias, então esses dois avisos são só por push.
- **Muse e as datas (13/12):** `GET /api/muse/datas` (`lib/muse/datas.ts`, `lerDatasDoMuse` em `services/muse-leitores.ts`): aniversários dos **outros adultos** e o de casamento, do mais próximo ao mais distante (`tipo`, `titulo`, `dia`, `faltam`, `lembrarPresente` = aniversário de outro adulto a até 30 dias). Sem ano, sem idade, sem filhos, sem o aniversário de quem tem a chave; o Presente oculto não é lido.
- **Plano do casal pelo Muse (13/12):** `POST /api/muse/agenda/pedidos-plano` (`lib/muse/plano-pedidos.ts`, `proporPlano`): compromisso com valor previsto e categoria. Ao confirmar em Configurações › Muse o dono escolhe **"Só eu (surpresa)"** (só ele é convidado) ou **"Os dois adultos"**; sempre só de adultos. O app cria o compromisso e o custo previsto; se o custo falhar, desfaz o compromisso. O valor não soma nos totais e o Muse não lê o custo dos compromissos existentes.
- Detalhes e decisões: `docs/passagem-datas-da-familia.md`.

## MVP público (versão sem conexão bancária)
- **Chave `NEXT_PUBLIC_CONEXAO_BANCARIA=desligada`** (`lib/recursos.ts`, `conexaoBancariaLigada()`): esconde o atalho "Adicionar outro banco" (`lib/listas-contas.ts`, `lib/configuracoes.ts`), faz `/contas/configuracoes/adicionar-banco` responder 404, recusa `guardarItemIdAcao` e `atualizarAgoraAcao` e faz os crons `sincronizar` e `sincronizar-pendentes` pularem. Sem a variável, tudo como sempre.
- **Primeiros passos** (`components/PrimeirosPassos.tsx`, dentro de `PainelMes`): conta sem contas, cartões e lançamentos vê o selo de versão de teste e os caminhos importar ou lançar à mão.
- Decisões, fatos da Play Store e próximas PRs: `docs/passagem-mvp-publico.md`.

## Nome do app: Levia (05/12/2026)
- O app passou de **Lev** para **Levia**. O nome fica em `lib/marca.ts` (`NOME_DO_APP`): o manifesto, o `applicationName` e o modelo de título das abas (`%s | Levia`, em `app/layout.tsx`) leem dali; as telas dão só o próprio título ("Entrar").
- Os textos das telas, a política e os termos foram trocados à mão. `tests/marca-sem-nome-antigo.test.ts` falha se a palavra solta "Lev" voltar a aparecer em código.
- **Ficam como estão** (não aparecem para a pessoa): tokens de cor `lev-*`, `MenuLev`, `menu-lev`, o repositório `celioNascimento/lev`, o projeto do Supabase e as migrations antigas.
- `VERSAO_DOCUMENTOS` não foi alterada: só o nome mudou nos textos. Decidir se a troca de nome exige novo aceite antes da versão pública.
- Logos e ícones novos em `public/` (`logo.png`, `logo-nome.png`, `logo-nome-branco.png`, `icons/*`, `app/favicon.ico`). O ícone usa só a vela, em fundo branco; o maskable tem folga para o recorte.

## 30. Textos e exclusão pública para o MVP (PR 2 do MVP público, feat/mvp-textos-e-exclusao-publica)
- **Página pública `/como-excluir-conta`** (abre sem login, em qualquer estágio do login; `PAGINAS_PUBLICAS` em `lib/auth/rotas.ts`). A Google Play exige, para app com cadastro, um endereço web onde a pessoa peça a exclusão da conta e dos dados; é o endereço a informar no formulário de segurança de dados. Texto em `lib/legal/exclusao-publica.ts` (`montarExclusaoPublica`), exibido por `DocumentoLegal`.
- **Conteúdo:** pelo aplicativo (Configurações › Privacidade › Excluir minha conta, palavra EXCLUIR, só adulto); sem acesso, por e-mail ao canal de privacidade (prazo de resposta do controlador); carência de 30 dias; o que é apagado e o que pode ficar (registro mínimo sem identificar a pessoa, cópias de segurança). `DIAS_DE_CARENCIA` e `PALAVRA_DE_CONFIRMACAO` vêm de `lib/privacidade/exclusao.ts`, então o texto acompanha a regra. Com `NEXT_PUBLIC_CONEXAO_BANCARIA=desligada`, não fala de bancos conectados nem de Pluggy.
- **Pedido por e-mail:** quem não consegue entrar (ou o adulto de um filho ou do tablet) escreve para o canal de privacidade; a exclusão é feita à mão pelo Célio, no mesmo prazo de 15 dias dos pedidos do titular, e segue a carência de 30 dias. Ainda não há função no banco nem tela para o encarregado executar isso; combinar o procedimento antes do lançamento.
- **Política (seção 13) e Termos (seção 11)** passaram a apontar para a página; `VERSAO_DOCUMENTOS` = `2026-12-06` (todos voltam ao `/aceite` uma vez).
- **E-mail do canal de privacidade e de suporte** continua `celio.gih@gmail.com` (provisório; aparece em público). Trocar por um endereço dedicado exige aumentar a versão de novo.
- Testes: `lib/legal/legal.test.ts`, `app/como-excluir-conta/page.test.tsx`, `lib/auth/rotas.test.ts`.

## 31. Investimentos sai da barra de abas e vai para o ☰ (feat/investimentos-no-menu, 06/12/2026)
- A barra de baixo de Contas (`components/BarraAbas.tsx`) passou de cinco para **quatro abas**: Mês, Pagar, Cartão e Saúde. A tela `/contas/investimentos` (e `/contas/investimentos/[instituicao]`) **continua existindo**; ela é aberta pela linha **Investimentos** do menu ☰ (`MENU_LEV` em `lib/menu-lev.ts`, logo abaixo de Contas, ícone de evolução). O bloco de Investimentos da tela Início também segue levando a ela.
- Efeito colateral: o botão redondo "+" de lançar à mão só aparece nas telas das abas, então deixou de aparecer em `/contas/investimentos`.
- Testes: `BarraAbas.test.tsx`, `menu-lev.test.ts`.

## 32. Muse (agente da Meta) lê o Levia e propõe compromissos (feat/muse-*, 12/12/2026)
- Desenho completo e decisões em [`passagem-muse.md`](passagem-muse.md). Uso pessoal do Célio; o Muse nunca grava sozinho: lê, e (com escopo agenda) só propõe.
- **Chave pessoal** (`lev_muse_...`, 30 dias, no máximo 2 ativas): gerada em Configurações > Perfil e segurança > Muse (`/seguranca/muse`, `app/seguranca/muse/`, só adulto com senha + código). Aparece uma vez; o banco guarda só o hash (`chaves_muse`). Regras puras em `lib/muse/chave.ts`; serviço em `services/chaves-muse.ts` (+ `chaves-muse-repo.ts`).
- **Telas enxutas (15/12):** a configuração virou um início com atalhos e telas curtas (`/seguranca/muse/chaves`, `nova-chave`, `como-conectar`, `o-que-ve`); ver [`passagem-muse-config.md`](passagem-muse-config.md). Textos em `lib/muse/textos.ts`.
- **Rotas** `GET /api/muse/atencao`, `/mes`, `/contas-a-pagar`, `/agenda` e `/openapi`, com `Authorization: Bearer`. Molde `responderMuse` em `services/muse-rotas.ts` (chave, limite de 60 pedidos/min por chave via `muse_contar_pedido`, leitura, resposta; erros só em código curto). Leituras em `services/muse-leitores.ts`.
- **O que nunca sai:** `lib/muse/exclusoes.ts` (presente oculto, menores e papel desconhecido, veículos, pedidos dos filhos, investimentos e projetos) e `lib/muse/lista-branca.ts` (só campos listados saem). Um campo ou ficha novo nasce bloqueado.
- A chave não é sessão do Supabase: o RLS não vale nas leituras, por isso as regras acima são em código e com teste. `/api/muse/*` está liberada em `lib/auth/rotas.ts` (cada rota confere a chave).
- Chave de teste (7 dias) só com `MUSE_CHAVE_DE_TESTE=sim` no servidor.
- **Escopo e agenda (PRs 1 a 4 de [`passagem-muse-agenda.md`](passagem-muse-agenda.md); #266 e #267 as últimas):** a chave tem escopo `leitura` (padrão) ou `agenda`, escolhido ao gerar. Com `agenda`, `POST /api/muse/agenda/pedidos` (criar) e `/pedidos-exclusao` (excluir) deixam um **pedido pendente** em `muse_pedidos` (24 h; 5 pendentes e 10 por hora por chave); `GET /api/muse/agenda/pedidos/{id}` informa a situação e `GET /api/muse/agenda/criados-pelo-muse` lista o que ele criou. Quem decide é o dono, na tela **Pedidos do Muse** (`/pedidos-do-muse`, desde 15/12; ver [`passagem-muse-telas.md`](passagem-muse-telas.md); `components/PedidosDoMuseServidor.tsx`, `components/PedidosDoMuse.tsx`, `services/muse-decisoes.ts`, ação `app/seguranca/muse/pedidos-acoes.ts`) ou pela fonte `muse` da faixa da home (só site, não o widget). Confirmar cria com `criarCompromisso(..., 'muse')` (família toda, sem repetição, `quadro_compromissos.origem = 'muse'`, selo "via Muse") ou apaga só compromisso com origem `muse`.
- **Orçamento e contas (PRs 1 a 4 de [`passagem-muse-orcamento.md`](passagem-muse-orcamento.md); #269 a #272):** leitura nova, com a mesma chave só de leitura: `GET /api/muse/orcamentos`, `/gastos-por-categoria`, `/previsao` e `/orcamentos/impacto` (regras em `lib/muse/orcamento.ts`, leitores em `services/muse-orcamento-leitores.ts`; só valor agregado por categoria e mês, presente oculto tirado antes de somar, projetos e investimentos fora; o Levia calcula o "cabe?" e o Muse só explica). O custo previsto do compromisso fica em `quadro_compromisso_custos` (só adulto; **não sai para o Muse**; tela em `components/CustoDoCompromisso.tsx`). Com escopo `agenda`, `POST /api/muse/agenda/pedidos-conta` propõe uma **conta a pagar avulsa** (nome, valor, vencimento, grupo e sub que existam no Levia; `lib/muse/conta-pedidos.ts`, `proporContaAPagar`); o dono confirma no mesmo lugar dos compromissos e `confirmarPedidoDoMuse` cria a conta por `criarContaAPagar`, no espaço Família, solta (sem ligação com o compromisso). Ajuste de orçamento o Muse só sugere em texto (não há rota de escrita).
- **Gasto proposto pelo Muse ([`passagem-muse-gasto.md`](passagem-muse-gasto.md); migration `muse_pedidos_gasto`):** com escopo `agenda`, `POST /api/muse/agenda/pedidos-gasto` propõe um **gasto manual** (descrição, valor, data de hoje até 7 dias atrás, grupo e sub que existam no Levia, nota; `lib/muse/gasto-pedidos.ts`, `proporGasto`). O dono confirma no mesmo lugar dos outros pedidos e `confirmarPedidoDoMuse` cria o gasto por `criarLancamento` (`services/manual.ts`, que agora aceita subcategoria), na conta manual de dinheiro da Família (a primeira; se não há, nasce "Dinheiro"). Não mexe na fatura do cartão. Gasto de mesmo valor até 3 dias de diferença (manual ou de extrato, lido com a sessão do dono, então presente oculto fica de fora) mostra o alerta "Parece já lançado" (`services/muse-gastos-repo.ts`), sem bloquear.
- **Veículos propostos pelo Muse (14/12; [`passagem-muse-veiculos-escrita.md`](passagem-muse-veiculos-escrita.md); #306 a #308; migration `muse_pedidos_veiculo`):** com escopo `agenda`, `POST /api/muse/agenda/pedidos-km`, `/pedidos-abastecimento`, `/pedidos-servico` e `/pedidos-vencimento` deixam um pedido pendente para veículo ativo da Família (o Muse informa só o `apelido`; números só como número JSON; regras puras em `lib/muse/veiculo-pedidos.ts`, `proporKm` e afins em `services/muse-pedidos.ts`). Cada regra roda ao propor e de novo ao confirmar. O dono confirma no mesmo lugar dos outros pedidos e `confirmarPedidoDoMuse` (via `prepararPedidoDeVeiculo`) grava pelos serviços do app (`registrarLeituraKm`, `registrarAbastecimentoPago`, `registrarServico`, `renovarVencimento`), com a sessão dele, só na Família; gasto com valor nasce em dinheiro e é desfeito se o passo seguinte falhar. Vencimento com conta a pagar aberta ligada é recusado. Alerta "Parece já lançado" nos pedidos com valor, sem bloquear.
- Testes: `lib/muse/*.test.ts`, `services/muse-decisoes.test.ts`, `services/muse-pedidos.test.ts`, `services/chaves-muse.test.ts`, `services/muse-rotas.test.ts`; banco em `supabase/tests/rls_chaves_muse.sql`, `rls_muse_agenda.sql` e `rls_muse_pedidos_conta.sql`.
- Documentação de privacidade: `lgpd-inventario.md`, seção 3.5 (Meta como destinatária, transferência internacional).

## 33. Análises (tela no ☰ e rota do Muse, feat/analises-*, 13/12/2026)
- Desenho e decisões em [`passagem-analises.md`](passagem-analises.md). A análise é calculada por regras (sem IA): pontos de atenção, mês contra mês até o mesmo dia, próximos 7 dias e frases prontas. Regras puras em `lib/analises/analise.ts` e `lib/analises/gastos.ts`; leitura única em `services/analises-leitor.ts`, pelos leitores do Muse (nada que o Muse não vê chega à análise).
- Tela `/analises` (só adulto, espaço Família; `components/TelaAnalises.tsx` e `PainelAnalises.tsx`), aberta pelo ☰. Rota `GET /api/muse/analise` com a mesma análise, passando pela lista branca (`lib/muse/analise.ts`). Sem migration; nada é gravado.
- Testes: `lib/analises/*.test.ts`, `services/analises-leitor.test.ts`, `components/PainelAnalises.test.tsx`, `lib/muse/analise.test.ts`.
- **Balanço semanal no celular (feat/balanco-semanal):** domingos às 20h, aviso por adulto com a análise (contagens e percentuais; reais só com "Mostrar valores"), pela chave "Resumo da manhã". Sem migration. `lib/analises/balanco.ts`, `services/avisos-balanco*.ts`, `app/api/cron/avisar-balanco-semanal/`. Ver `passagem-analises.md`.

## 34. Visual mais elegante (tema escuro primeiro) e bloco "Como está o mês" (feat/visual-*, feat/home-bloco-mes, 14/12/2026)
- Desenho e decisões em [`passagem-visual-escuro.md`](passagem-visual-escuro.md). Só visual: nenhuma função muda, sem migration.
- **Base escura** (`app/globals.css`, só com a classe `dark`): cantos de 24 px (`--radius-2xl`) e 16 px (`--radius-xl`), borda discreta nos cards, cabeçalho mais fundo e sem sombra (`:root.dark .shadow-sm`).
- **Home e listas:** ícones em círculo em `ListaDeCards`, faixa de urgência com ícone dourado, fichas (`Bloco`) e Projetos ativos mais respirados.
- **Bloco opcional `como-esta-o-mes`** (desligado, só adulto, primeiro do catálogo): sobrou, entrou e gastou, 3 maiores categorias e o sobrou dos últimos 6 meses, com as contas da aba Mês. Regras em `lib/home/mes-bloco.ts`, leitura em `services/home-mes.ts` (`lerBlocoDoMes`), desenho em `components/ComoEstaOMes.tsx`. Passou a ser o mesmo bloco do widget (antes só dele).
- Testes: `lib/home/mes-bloco.test.ts`, `components/ComoEstaOMes.test.tsx`, `lib/home/blocos.test.ts`, `lib/widget/escolha.test.ts`, `components/PainelPersonalizarInicio.test.tsx`.

## 35. Conector do Claude: servidor MCP (feat/mcp-*, 28/12/2026)
- Desenho e decisões em [`passagem-mcp.md`](passagem-mcp.md). Cada adulto liga o próprio Claude ao Levia como conector personalizado, com o endereço que aparece em Configurações > Aplicativos conectados.
- **Login:** OAuth 2.1 do Supabase. A tela de consentimento é do Levia (`/oauth/consentimento`, exige senha + código), onde o adulto escolhe a permissão: só leitura, ou leitura e escrita. A conexão fica em `conexoes_mcp`; ver e desligar em `/seguranca/conexoes`. Regras em `lib/mcp/consentimento.ts`; serviço em `services/conexoes-mcp.ts`.
- **Servidor:** `POST /api/mcp` (JSON-RPC escrito à mão, sem estado, sem dependência nova) e `/api/mcp/recurso` (descoberta do login). Token conferido em `services/mcp-acesso.ts`: precisa da conexão ativa, das mesmas barreiras da chave do Muse e da casa da conexão; 60 chamadas por minuto (`mcp_contador`).
- **Ferramentas** (catálogo em `lib/mcp/ferramentas.ts`, quem atende em `services/mcp-ferramentas.ts`):
  - **Leitura (15):** as 12 do Muse, pelos mesmos leitores e listas brancas, mais compras, tarefas e lembretes (`lib/mcp/quadro.ts`). Em `services/mcp-leituras.ts`.
  - **Pedidos (10):** compromisso com ou sem custo, excluir compromisso criado pelo Claude, gasto, conta a pagar, novo valor de conta que já existe (`propor_valor_da_conta`, ver [`passagem-contas-valor-do-mes.md`](passagem-contas-valor-do-mes.md)), km, abastecimento, serviço e vencimento do veículo. Mesma fila do Muse (`muse_pedidos` com `origem = 'claude'`), confirmada em Pedidos para confirmar (`/pedidos-do-muse`), com o selo "via Claude". Em `services/mcp-pedidos.ts`.
  - **Quadro direto (6):** pôr e marcar itens de compra, criar e concluir as próprias tarefas e lembretes, pelas mesmas funções do app; nada apaga; 30 mudanças por hora (`mcp_escritas`). Em `services/mcp-quadro.ts`.
- **Banco:** migrations `20261228130000_conexoes_mcp`, `20261228140000_mcp_contador`, `20261228150000_mcp_pedidos`, `20261228160000_mcp_escritas` e `20261228180000_mcp_pedidos_valor_conta`, cada uma com teste de RLS em `supabase/tests/`.
