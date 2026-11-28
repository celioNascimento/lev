# Mapa dos módulos do Lev

Atualizado em 2026-11-28. Para cada módulo: tela → componente → hook → service → lib → tabelas → testes.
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
| Componentes | `AreaProtegida` (sessão no servidor, aviso de segundo aparelho), `FerramentaCard` |
| Lib | `lib/ferramentas.ts` (lista das ferramentas; `disponivel` e `href`) |

## 3. Contas: aba "Mês" (`/contas`)

| Camada | Arquivos |
|---|---|
| Rota | `app/contas/page.tsx`, `layout.tsx` (fundo, barra de abas, `pb-24`) |
| Loader (servidor) | `components/ContasDoMes.tsx` |
| Desenho | `PainelMes`, `CartoesSaldoFatura` (dois cards: saldo das contas, que abre a lista por conta, e fatura), `CabecalhoAzul`, `BarraAbas`, `EsqueletoContas`, `EditorCategoria` (lista "Para revisar") |
| Hooks | `useEditorCategoria`, `useAlternar` (abre/fecha a lista de contas) |
| Services | `financas-repo.ts` (`listarTransacoes`, `listarCartoes`, `listarContas`), `personalizacao-repo.ts` (`listarRegras`) |
| Lib (`lib/financas/`) | `tipos.ts`, `categorias.ts`, `classificar.ts`, `resumo-mes.ts` (`resumoDoMes`), `painel.ts` (`montarPainel`), `periodo.ts`, `formatar.ts` (`formatarAtualizacao`) |
| Banco | `transacoes_bancarias`, `contas_bancarias`, `regras_categoria` |
| Banco extra | `contas_bancarias` (saldo das contas BANK, da última sincronização) |
| Testes | `lib/financas/financas.test.ts`, `painel.test.ts`, `periodo.test.ts`; `components/PainelMes.test.tsx`, `CartoesSaldoFatura.test.tsx`, `BarraAbas.test.tsx` |

### 3a. Cartão "pelo caixa" (seletor Por compra / Pelo caixa na aba Mês, `?visao=caixa`)

| Camada | Arquivos |
|---|---|
| Desenho | `SeletorVisao`, `PainelMes` (explicação e rótulo "Saiu da conta"), `CartoesSaldoFatura` ("Vence 07/12"), `FormFatura` (aba Saúde) |
| Ação / service | `salvarConfigCartaoAcao` → `personalizacao.ts` (`salvarConfigCartao`) → `personalizacao-repo.ts` (`listarConfigCartao`, gravação) |
| Lib | `lib/financas/fatura.ts` (`mesDoCaixa`, `configEfetiva`, `proximoVencimento`), `resumo-mes.ts` e `painel.ts` (parâmetro `caixa`), `validar.ts` (`validarDia`) |
| Banco | `config_cartao`; `transacoes_bancarias.fatura_mes_previsto` e `fatura_fechamento`; `contas_bancarias.fechamento_fatura`/`vencimento_fatura` |
| Pluggy | `creditCardMetadata.billForecastDate` ("AAAA-MM") e `billClosingDate` em `services/pluggy/mapeadores.ts` |
| Testes | `lib/financas/fatura.test.ts`, `services/personalizacao.test.ts`, `components/PainelMes.test.tsx`, `PainelSaude.test.tsx` |

Regra: pelo caixa, a compra no cartão conta no mês em que a fatura vence. Prioridade das datas: (1) mês de fatura informado pelo Pluggy na compra; (2) dias da conta do cartão informados pelo Pluggy; (3) o que a pessoa cadastrou na aba Saúde; (4) padrão: fecha no último dia do mês e vence no dia 7. Pagamento da fatura continua fora dos gastos nas duas visões. A previsão de meses futuros segue "por compra".

### 3b. Previsão de meses futuros (até 12 meses à frente, mesma rota `/contas?mes=AAAA-MM`)

| Camada | Arquivos |
|---|---|
| Loader | `ContasDoMes.tsx` (mês > hoje vira previsão), `ContasDoCartao.tsx` (mês futuro mostra só as parcelas) |
| Desenho | `PainelPrevisao`, `PainelCartaoPrevisto`, `ListaParcelas` |
| Lib | `lib/financas/previsao.ts` (`montarPrevisao`, `parcelasDoMes`, `mesesDaMedia`, `limiteFuturo`); `periodo.ts` (`resolverMes` com `limite`) |
| Banco | `transacoes_bancarias` (parcelas), `renda_casa` |
| Testes | `lib/financas/previsao.test.ts`, `components/PainelPrevisao.test.tsx` |

Cálculo: gasto previsto = parcelas lançadas (a mais recente de cada compra projeta as que faltam) + média por categoria do que NÃO é parcela nos últimos 3 meses fechados. O mês atual e o primeiro mês com dados (pode ser parcial) ficam fora da média. Sobra prevista = renda cadastrada (aba Saúde) − gasto previsto; sem renda, só o gasto. Compras parceladas novas só entram depois de feitas; compras grandes pontuais pesam na média.

## 4. Contas: aba "Cartão" (`/contas/cartao`)

| Camada | Arquivos |
|---|---|
| Rota / loader | `app/contas/cartao/page.tsx`, `components/ContasDoCartao.tsx` |
| Desenho | `PainelCartao` (compras por dia, parcelas futuras, maiores compras; filtros de categoria em botões de 44 px que quebram em linhas, com o total de cada categoria) |
| Hook | `useEditorCategoria` (via `EditorCategoria`) |
| Lib | `lib/financas/cartao.ts` (`detectarParcela`, `montarPainelCartao`) |
| Banco | `transacoes_bancarias` (campos de parcela), `faturas_cartao` |
| Testes | `lib/financas/cartao-investimentos.test.ts`, `components/PainelCartao.test.tsx` |

## 5. Contas: aba "Investimentos" (`/contas/investimentos`)

| Camada | Arquivos |
|---|---|
| Rota / loader | `app/contas/investimentos/page.tsx`, `components/ContasInvestimentos.tsx` |
| Desenho | `PainelInvestimentos` (total, aplicado, lucro, divisão por tipo, lista, evolução) |
| Services | `financas-repo.ts` (`listarInvestimentos`, `listarHistoricoInvestimentos`) |
| Lib | `lib/financas/investimentos.ts` (`rotuloTipo`, `nomeCurto`, `montarPainelInvestimentos`, `evolucaoInvestimentos`) |
| Banco | `investimentos`, `historico_investimentos` |
| Testes | `cartao-investimentos.test.ts`, `components/PainelInvestimentos.test.tsx` |

Obs.: a evolução só desenha com 2 ou mais fotos diárias; o lucro ignora aplicações sem `valor_aplicado`.

## 6. Contas: aba "Saúde" (`/contas/saude`)

| Camada | Arquivos |
|---|---|
| Rota / loader | `app/contas/saude/page.tsx`, `components/ContasSaude.tsx` |
| Desenho | `PainelSaude`, `FormulariosSaude` (renda e orçamento) |
| Hook | `useEnvioSaude` |
| Ações | `app/contas/acoes.ts`: `salvarRendaAcao`, `salvarOrcamentoAcao`, `removerOrcamentoAcao` |
| Services | `personalizacao.ts` (regras), `personalizacao-repo.ts` (`listarRenda`, `listarOrcamentos`, gravações) |
| Lib | `lib/financas/saude.ts` (`avaliarSaude`, `mediaGastoMensal`, `diasNoMes`), `validar.ts` (`validarValor`, `validarMesInicio`, `rendaDoMes`) |
| Banco | `renda_casa`, `orcamentos_categoria` |
| Testes | `services/personalizacao.test.ts`, `lib/financas/estabelecimento-saude.test.ts`, `components/PainelSaude.test.tsx` |

Análises: quanto da renda já foi gasto, orçamento por categoria, reserva de emergência, peso do cartão na renda. O Célio e a esposa centralizam o gasto num cartão só.

## 7. Contas: editar categoria (transversal às abas Mês e Cartão)

| Camada | Arquivos |
|---|---|
| Desenho | `components/EditorCategoria.tsx` (painel inferior em 2 passos) |
| Hook | `hooks/useEditorCategoria.ts` |
| Ações | `corrigirCategoriaAcao`, `contarSemelhantesAcao` |
| Service | `personalizacao.ts` (`corrigirCategoria`, `contarSemelhantes`) |
| Lib | `lib/financas/estabelecimento.ts` (`sugerirTrecho`, `contarIguais`), `validar.ts` (`validarGrupo`, `validarTrecho`) |
| Banco | `regras_categoria` (por `trecho` OU `transacao_id`) |
| Testes | `components/EditorCategoria.test.tsx`, `services/personalizacao.test.ts` |

## 8. Sincronização com o banco (Pluggy)

| Camada | Arquivos |
|---|---|
| Rota (cron) | `app/api/cron/sincronizar/route.ts` + `vercel.json` (todo dia 09:00 UTC) |
| Services | `services/sincronizacao.ts` (orquestra), `services/pluggy/cliente.ts`, `pluggy/mapeadores.ts`, `pluggy/tipos.ts`, `services/banco-repo.ts` |
| Lib | `lib/pluggy-config.ts` (lê variáveis; só servidor), `lib/supabase/admin.ts` |
| Banco | `conexoes_bancarias`, `contas_bancarias`, `transacoes_bancarias`, `faturas_cartao`, `investimentos`, `historico_investimentos` |
| Testes | `app/api/cron/sincronizar/route.test.ts`, `services/sincronizacao.test.ts`, `services/pluggy/*.test.ts`, `lib/pluggy-config.test.ts` |
| Variáveis | `PLUGGY_CLIENT_ID`, `PLUGGY_CLIENT_SECRET`, `PLUGGY_ITEM_ID`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` (todas só de servidor) |

Janela: 90 dias na primeira leitura, 15 dias nas seguintes. Só faz upsert, nunca apaga. Guarda uma foto diária dos investimentos.

## 9. Infraestrutura transversal

| Assunto | Arquivos |
|---|---|
| Clientes Supabase | `lib/supabase/client.ts`, `server.ts`, `admin.ts`, `proxy.ts` (renovação da sessão no `proxy.ts` da raiz) |
| Variáveis | `lib/env.ts`, `.env.example` |
| PWA | `app/manifest.ts`, `public/icons/` |
| Estilo | `app/globals.css` (tema Tailwind 4), `app/layout.tsx` (Geist) |
| Guardas de qualidade | `tests/padrao-visual.test.ts`, `tests/migrations.test.ts` |

## Onde mexer quando alguém pedir...

| Pedido | Vá em |
|---|---|
| "Mudar um texto ou visual da tela X" | `components/PainelX.tsx` (e o teste ao lado) |
| "Mudar uma conta ou regra (o que conta como gasto)" | `lib/financas/` (`resumo-mes.ts`, `classificar.ts`) |
| "Nova categoria padrão" | `lib/financas/categorias.ts` |
| "Novo campo vindo do banco" | migration + `services/pluggy/mapeadores.ts` + `banco-repo.ts` + `financas-repo.ts` |
| "Nova gravação do usuário" | receita "Adicionar uma gravação" em `arquitetura.md` |
| "Cor, fonte ou degradê" | `app/globals.css`, `components/CabecalhoAzul.tsx` |
| "Outra pessoa/casa" | `obterCasaId` em `services/personalizacao-repo.ts` e `banco-repo.ts` (hoje assume uma casa) |
