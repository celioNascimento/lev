# Arquitetura do Lev

Atualizada em 2026-11-30. Este é o mapa: onde cada coisa mora e quem pode falar com quem.
Para achar uma tela ou um módulo específico, veja [`modulos.md`](modulos.md).
Estado do projeto e pendências: [`passagem.md`](passagem.md). Visão e produto: [`visao.md`](visao.md).

## Regra de ouro: cada camada faz uma coisa

| Camada | Pasta | Faz | NÃO faz |
|---|---|---|---|
| **Cliente** (Supabase) | `lib/supabase/` | Cria a conexão com o banco: navegador, servidor (com a sessão) ou admin (chave de serviço) | Regra de negócio |
| **Service** | `services/` | Fala com o banco ou com serviços externos (Pluggy). Entrega dados prontos ou grava | Desenhar tela, guardar estado de tela |
| **Lib** (regra pura) | `lib/` | Funções puras: classificar, resumir, validar, formatar, rotas. Sem rede, sem React | Acessar banco |
| **Hook** | `hooks/` | Estado e comportamento de uma tela (passos, erros, "salvando...") | Consultar o banco direto, desenhar |
| **Componente** | `components/` | Desenha a tela com o que recebe por props | Acessar banco |
| **Rota / página** | `app/` | Liga tudo: lê a sessão, chama os services, entrega aos componentes | Regra de negócio longa |
| **Ação do servidor** | `app/**/acoes.ts` | Porta de entrada das gravações vindas da tela (`'use server'`) | Regra de negócio (vai no service) |

Se estiver em dúvida onde colocar algo, pergunte: "isso conversa com o banco?" (service), "é conta ou decisão sem tela?" (lib), "é estado da tela?" (hook), "é desenho?" (componente).

## Fluxo de uma leitura (ex.: tela "Como está o mês")

```
app/contas/page.tsx            (Suspense + esqueleto)
  └─ components/ContasDoMes    (loader no servidor: confere login, chama services)
       ├─ lib/auth/sessao          obterUsuarioAtual()
       ├─ lib/supabase/server      cliente COM a sessão da pessoa (RLS vale)
       ├─ services/financas-repo   listarTransacoes, listarCartoes
       ├─ services/personalizacao-repo  listarRegras
       ├─ lib/financas/painel      montarPainel (regra pura)
       └─ components/PainelMes     desenha (props prontas)
```

Leituras usam sempre o cliente do **usuário** (RLS): quem não é da casa ou não passou pelo segundo fator não recebe nada.

## Fluxo de uma gravação (ex.: corrigir categoria)

```
components/EditorCategoria          desenha
  └─ hooks/useEditorCategoria       passos, erro, "salvando"
       └─ app/contas/acoes.ts       'use server': confere login, chama o service, revalidatePath
            └─ services/personalizacao.ts      regras de negócio, valida entradas, fala com o repo
                 └─ services/personalizacao-repo.ts   grava com o cliente ADMIN
```

Gravações de dados da casa só no servidor, com o cliente admin (chave de serviço), **depois** de `obterCasaId()` confirmar, por uma consulta com o login da pessoa, que ela é membro da casa com segundo fator. As tabelas têm RLS só de leitura (`select`).

## Fluxo de sincronização (Pluggy → Supabase)

```
vercel.json (cron diário 09:00 UTC) → app/api/cron/sincronizar/route.ts   (confere CRON_SECRET)
  └─ services/sincronizacao.ts          orquestra
       ├─ services/pluggy/cliente.ts    fala com a API do Pluggy
       ├─ services/pluggy/mapeadores.ts converte o formato do Pluggy para o nosso
       └─ services/banco-repo.ts        upsert no banco (cliente admin). Nunca apaga
```
O cron lê as conexões das variáveis da Vercel **mais** as guardadas em `conexoes_bancarias` (`sincronizarTudo`, sem repetir).

## Adicionar banco e carga dos dados

Banco novo: a pessoa o conecta no dashboard do Pluggy (botão em Configurações, endereço em `PLUGGY_DASHBOARD_URL`), copia o Item ID da URL e cola em Configurações (`extrairItemId` aceita o id ou o endereço inteiro); **Atualizar agora** lê tudo de novo.
```
components/AtualizarAgora → hooks/useAtualizarAgora
  └─ app/contas/acoes.ts  atualizarAgoraAcao ('use server': login + casa + 2FA; after() roda a leitura)
       └─ services/sincronizar-tudo.ts   env (PLUGGY_ITEM_IDS) + conexoes_bancarias, sem repetir → sincronizarTodas
```
Quem já tem o Item ID cola em Configurações (`FormItemId` → `guardarItemIdAcao` → `services/item-manual.ts`, que confere no Pluggy e guarda em `conexoes_bancarias`); conexão que nunca carregou pode ser removida (`removerConexaoAcao`). O cron diário usa o mesmo `sincronizarTudo`. Se o Pluggy ainda lê um banco na 1ª leitura, `sincronizar` devolve `aguardando_pluggy` sem marcar leitura, e o cron `sincronizar-pendentes` (a cada 10 min; `lib/pluggy-pendentes.itensPendentes` = conexões nunca lidas + ids da Vercel ainda não guardados) repete até dar certo. A autenticação dos crons é `lib/auth/cron.ts`. Configurações lê `listarConexoes` (RLS); `lib/financas/conexoes.ts` dá o estado de cada banco e `ListaConexoes` recarrega a cada 15 s enquanto houver "Carregando".

## Importação de extratos
Mesma regra de camadas, com um cuidado extra: a prévia **não grava nem guarda nada**. O aparelho lê o arquivo (texto) e manda para a ação do servidor; `previaImportacao` só compara com o que a conta já tem. `confirmarImportacao` lê os mesmos arquivos de novo e grava um lote por arquivo (`importacoes` + linhas com `lote_id`); desfazer apaga o lote (cascata). Leitura usa o cliente do usuário (RLS), gravação o de serviço, depois de `obterCasaId()`. A parte pura (ler, repetidas, sugerir, prévia) fica em `lib/financas/importar/`.

Presente oculto: `existentes()` também traz, via `lancamentos_reservados`, os lançamentos que outra pessoa escondeu de quem importa (só os da conta do arquivo, por valor e dia), para a linha do arquivo contar como "já existia" e não nascer uma cópia visível. A conferência é no servidor; a tela só mostra a contagem.

## Três clientes Supabase: qual usar

| Cliente | Arquivo | Quando | RLS |
|---|---|---|---|
| Navegador | `lib/supabase/client.ts` | Login e segundo fator, dentro de hooks/services de tela | Vale |
| Servidor | `lib/supabase/server.ts` | Leituras nas páginas e loaders, com a sessão nos cookies | Vale |
| Admin | `lib/supabase/admin.ts` | Gravações (ações) e cron | Ignora (por isso só servidor) |

## Segurança (resumo)

- Login por e-mail e senha, cadastro fechado. Segundo fator (TOTP) a cada entrada; 2 aparelhos por pessoa.
- `proxy.ts` (no lugar de middleware, Next 16) aplica as rotas por estado de login; regras em `lib/auth/rotas.ts`.
- RLS em todas as tabelas, via `public.sou_membro_da_casa(casa_id)`, que exige `aal2` (senha + código) **e papel adulto**.
- **Única exceção ao segundo fator: o tablet da família** (papel `quadro` em `casa_membros`; passagem em `passagem-cadastro-da-familia.md`, PR 10). Ele não tem como cadastrar um aparelho, então entra só com sessão `aal1`, e isso vale em três lugares, todos presos ao papel/marcador do tablet:
  - banco: `sou_da_casa`, `meu_papel_na_casa` e `casas_do_quadro` aceitam `aal2` **ou** papel `quadro`. `sou_membro_da_casa` não mudou, então o tablet nunca lê dinheiro, projetos, contas a pagar nem cofre; filho e adulto continuam exigindo `aal2`. O tablet só lê (os serviços de gravação recusam o papel `quadro`);
  - `lib/auth/rotas.ts` + `lib/supabase/proxy.ts`: conta com `app_metadata.tablet = true` (só o servidor, com a chave de serviço, grava isso) abre só `/quadro...`, em qualquer nível de login; o resto volta ao Quadro;
  - pareamento: código de 8 caracteres de uso único, 10 min, só o hash no banco (`casa_tablet_codigos`), gerado por adulto autorizado a gerir e digitado no tablet em `/tablet` (rota aberta no `decidirRota` só nesse caminho). O servidor cria um login interno (`tablet.<código>@familia.lev.invalid`) com senha aleatória de 64 caracteres que só existe durante o pedido (entra com ela e a descarta); a sessão fica nos cookies do tablet e dura até um adulto desligar (`gerir_desligar_tablet` + apagar o login). Máximo de 3 tablets por família. Registro: `pareou_tablet` / `desligou_tablet`.
- Segredos (Pluggy, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`) só em variáveis de servidor. Nunca em código nem no chat.
- **API do Muse (`/api/muse/*`, leitura e pedidos):** única entrada de servidor que lê dados da casa **sem sessão do Supabase**. O Muse (agente da Meta) manda uma chave pessoal em `Authorization: Bearer`; o servidor confere o hash em `chaves_muse` (tabela sem política de RLS, só chave de serviço), descobre a pessoa e a casa Família e lê com o cliente admin. Como o RLS não protege esse caminho, a proteção é em código: lista branca de campos e filtros de exclusão (`lib/muse/`), consulta sempre presa ao `casa_id` e ao usuário da chave, limite de 60 pedidos por minuto por chave (contado no banco) e erro sem dado em qualquer dúvida. A chave **nunca escreve no Quadro**: com escopo `agenda` ela só grava um pedido pendente em `muse_pedidos` (criar ou excluir compromisso, criar conta a pagar avulsa, lançar gasto manual ou registrar km, abastecimento, serviço e vencimento de veículo da Família), e quem cria ou apaga é o adulto dono, no app, com a sessão dele. As leituras de orçamento (`/orcamentos`, `/gastos-por-categoria`, `/previsao`, `/orcamentos/impacto`) entregam só valor agregado por categoria e mês. Detalhes em `passagem-muse.md`, `passagem-muse-agenda.md`, `passagem-muse-orcamento.md` e `passagem-muse-veiculos-escrita.md`.
- **Conector do Claude (`/api/mcp`, servidor MCP):** segunda entrada de servidor que lê dados da casa sem a sessão do app. O Claude de cada adulto manda um token OAuth emitido pelo servidor OAuth do Supabase; o servidor confere o token (`getClaims`) e a conexão ativa em `conexoes_mcp` (tabela sem política, só chave de serviço), criada na tela de consentimento do Levia com senha + código. Como o token não carrega o 2º fator que o RLS exige, a leitura e a escrita usam o cliente admin presas ao `casa_id` e ao usuário da conexão, com as mesmas listas brancas e exclusões do Muse. Os pedidos entram na mesma fila do Muse (`muse_pedidos`, `origem = 'claude'`; o novo valor de conta que já existe, `acao = 'valor_conta'`, é só do Claude) e só valem com a confirmação do adulto; a escrita direta fica restrita à lista de compras e às tarefas e lembretes da própria pessoa, pelas mesmas funções do app. Limites contados no banco: 60 chamadas por minuto e 30 mudanças no Quadro por hora por conexão. Detalhes em `passagem-mcp.md`.
- Nada é indexado por buscadores (`robots` no layout).

## Banco e RLS

Projeto Supabase: `lev-homologacao` (`wnljqnsixssvyeochnud`), o único ambiente por ora (não existe produção do Lev).

| Tabela | O que guarda | Quem escreve |
|---|---|---|
| `casas`, `casa_membros` | A casa e quem é membro | Manual (SQL) |
| `conexoes_bancarias` | Item do Meu Pluggy, status, validade da autorização | Sincronização |
| `contas_bancarias` | Contas e cartões (`tipo` BANK ou CREDIT) | Sincronização |
| `transacoes_bancarias` | Movimentações; no cartão traz `parcela_atual`, `parcela_total`, `valor_total_compra`, `fatura_pluggy_id`, `fatura_mes_previsto`, `fatura_fechamento` | Sincronização |
| `faturas_cartao` | Faturas (hoje vêm vazias do Pluggy) | Sincronização |
| `investimentos` | Aplicações (Nubank etc.) | Sincronização |
| `historico_investimentos` | Foto diária de cada aplicação (única por investimento + dia) | Sincronização |
| `regras_categoria` | Categoria escolhida: por trecho do nome OU por compra específica | Ações do servidor |
| `renda_casa` | Renda mensal da casa, com `vigente_desde` | Ações do servidor |
| `orcamentos_categoria` | Teto por categoria (PK casa + grupo) | Ações do servidor |
| `orcamentos_subcategoria` | Teto por subcategoria (PK casa + grupo + sub). Aplicada em 01/12 | Ações do servidor |
| `contas_a_pagar` | Contas fixas, anuais e avulsas (categoria obrigatória, estimado, início/fim) | Ações do servidor |
| `sugestoes_recusadas` | Saídas do extrato que a pessoa disse que não são de uma conta/mês (PK conta + mês + saída) | Ações do servidor |
| `lancamentos_consolidados` | Lançamento do banco que já absorveu um lançamento à mão (PK = o do banco) | Só a função `consolidar_lancamento_manual` |
| `pares_recusados` | Par à mão × banco que a pessoa disse "são dois" (PK manual + banco) | Ações do servidor |
| `pagamentos_conta` | O que foi pago em cada mês (PK conta + competência; valor real, forma banco/dinheiro, gasto manual ligado) | Ações do servidor |
| `contas_a_pagar_valores` | Valor esperado de um mês de uma conta, no lugar do estimado (PK conta + competência). Migration `20261228170000_contas_valor_do_mes` | Ações do servidor |
| `assinaturas_push` | Celulares que ligaram o aviso das contas (endereço e chaves do Web Push; um por navegador). **Sem nenhuma permissão para o navegador**, só o servidor lê e grava | Ações do servidor e cron |
| `avisos_preferencias` | Chaves de aviso por pessoa (`contas`, `compromissos`, `casa`, `resumo`, `mostrar_valores`, `cartao`; sem linha = tudo ligado). A pessoa **lê só a própria linha**; grava só o servidor | Ações do servidor |
| `avisos_compromissos_enviados` | Chave de cada aviso de compromisso já enviado (pessoa + chave), para não repetir. **Sem nenhuma permissão para o navegador**; sem texto do aviso; apagada depois de 7 dias (as chaves `cartao:*` depois de 120) | Cron |
| `tags`, `tag_transacao` | Tags nos gastos (nome, período, "fora da média") e as compras de cada uma | Ações do servidor |
| `config_cartao` | Dia de fechamento (nulo = último dia), de vencimento e `contar_fatura` (`compra` ou `vencimento`) | Ações do servidor |
| `categorias_usuario` | Categorias criadas pela pessoa (nome por casa), mesmo sem compras | Ações do servidor |
| `notas_transacao` | Observação livre por compra (chave: `transacao_id`) | Ações do servidor |
| `apelidos_banco` | Nome curto de cada conta/cartão (chave: nome original do banco) | Ações do servidor |
| `ajustes_caixa` | Escolhas sobre o caixa: entrada marcada como renda, mês (AAAA-MM) de cada pagamento de fatura, com o cartão pago (`conta_id`, opcional), e mês de competência de um gasto (`mes_gasto`, "Esse gasto é de outro mês"). Única por (transação, tipo) | Ações do servidor |
| `faturas_mes` | Total da fatura como o app do cartão mostra, por cartão e mês de vencimento, com fechamento e vencimento opcionais. Única por (conta, mês) | Ações do servidor |
| `compras_fatura` | Fatura (mês de vencimento) escolhida pelo usuário para uma compra de cartão. Única por transação | Ações do servidor |
| `config_cartao_conta` | Fechamento e vencimento de cada cartão. Única por cartão; sem linha, vale `config_cartao` (da casa) | Ações do servidor |
| `projetos` | Projeto da casa: nome, tipo (obra, compra, viagem, meta), situação e observação | Ações do servidor |
| `projeto_gastos` | Compra marcada como de um projeto (e item): por transação ou por chave de compra parcelada.  | Ações do servidor |
| `projeto_itens` | Itens do orçamento de um projeto (apagar o projeto apaga os itens) | Ações do servidor |
| `projeto_previsto` | Quanto se planeja gastar em um item em um mês (AAAA-MM). Única por (item, mês) | Ações do servidor |
| `projeto_item_links` | Links de referência de um item: título, endereço (só http/https) e preço opcional (só referência) | Ações do servidor |

Presente oculto: `ocultacoes_transacao` (só quem marcou lê), `transacoes_bancarias.oculta_id`, `perfis_pessoa` (cada pessoa lê a sua linha). A policy de leitura de `transacoes_bancarias` (e de notas, categoria por compra, divisões, tags, projetos, ajustes de caixa, compras de fatura e transferências internas) exclui a linha para quem está oculto agora. `lancamentos_reservados(p_desde)` devolve a esse alguém só valor, data, tipo, conta, moeda e parcela; `ocultar_lancamento`/`mostrar_lancamento` só o servidor chama; `membros_da_casa(p_casa)` devolve id e nome de quem divide a casa.

Regras de RLS: todas as tabelas só permitem `select` para membro com `aal2`; ninguém grava pelo navegador.

Migrations em `supabase/migrations/` (todas aplicadas em homologação; as mais novas: `presente_oculto`, `perfis_pessoa`, `orcamentos_excluidos`, `contas_a_pagar`, `sugestoes_recusadas`; `avisos_preferencias` e `avisos_compromissos_enviados` aplicadas em 13/12):
`casas_e_membros`, `exigir_segundo_fator_no_banco`, `dados_bancarios`, `historico_investimentos_e_parcelas`, `categorias_renda_orcamento`, `fatura_cartao`, `categorias_usuario_e_contar_fatura` (todas aplicadas), `projetos`, `projeto_item_links` (todas aplicadas), `tags`, `subcategorias`, `orcamentos_subcategoria`, `projeto_gastos` (aplicadas em 01/12).
Testes de RLS (SQL, rodados na homologação): `supabase/tests/rls_*.sql`.
`tests/migrations.test.ts` barra comandos destrutivos em migrations novas.

## Regras de negócio que não são óbvias (Contas)

- Mês do calendário, no fuso `America/Sao_Paulo`.
- Pluggy: em conta BANK, débito é negativo e crédito positivo. No cartão (CREDIT) é o contrário. Por isso `fluxoNormalizado` (`fluxo = -valor` nos cartões).
- Ficam fora do "gastou": pagamento de fatura, transferência entre contas próprias e investimentos. Estorno abate da categoria.
- Categoria: categoria do Pluggy (inglês) → grupo em português (`lib/financas/categorias.ts`) → regra da pessoa. A regra por compra vence a regra por nome.
- Cartão: **sempre pelo caixa** (decisão do Célio em 28/11): nunca no mês da compra; conta no mês em que a fatura vence. O topo da aba Mês é Entrou − Saiu da conta − Fatura = Sobrou (`modulos.md`, seção 3e). Detalhe da visão "pelo caixa" por compra: fecha (fecha no último dia, vence dia 7 por padrão). Ver `modulos.md`, seção 3a. Ao fechar, a fatura pede confirmação do total e das compras perto do fechamento (`modulos.md`, 4e). Todas as compras do cartão chegam do Pluggy como pendentes e sem fatura (conexão Meu Pluggy), por isso as datas vêm da configuração.
- Previsão (mês futuro): parcelas lançadas + média por categoria do que não é parcela (3 meses fechados). Ver `modulos.md`, seção 3b.
- Presente oculto: lançamento escondido de quem lê vale nos totais e no saldo, mas aparece como linha neutra e na fatia "Em processamento" (sempre por último, sem link, fora de orçamento e da média da previsão). Leituras usam o login da pessoa; o cliente de serviço só grava, depois de conferir a visibilidade. Nenhuma leitura nova pode devolver lançamento ao usuário por cliente de serviço. Ver `modulos.md`, seção 18.
- Saldo das contas: vem da última sincronização (1x por dia); a tela diz "atualizado hoje às ...".
- Renda: hoje chega como "transferência da mesma pessoa" de outro banco, que ainda não está conectado. O Lev não a conta sozinho (podia ser movimento entre contas suas); o Célio marca com "É renda" no extrato (`ajustes_caixa`).

## Padrão visual

- Fonte única **Geist** (pacote `geist`, carregada em `app/layout.tsx`), igual ao PQF. Pesos 400, 500 e 600. Nunca `font-bold`, `font-extrabold`, `font-black`, itálico, serifa ou `tracking-tighter`.
- Escala de letras (em `app/globals.css`, `@theme`): texto corrido 15 px (`text-base`), `text-sm` 13 px, `text-xl` 18 px, `text-2xl` 21 px, `text-3xl` 26 px, `text-5xl` 40 px. Um pouco menor que o padrão do Tailwind, por pedido do Célio (celular).
- Títulos em caixa normal. Caixa alta só em rótulo pequeno (`text-xs` ou `text-sm`).
- Valores em reais com `tabular-nums`.
- Cores (em `app/globals.css`): `lev-azul` #1e1c6e, `lev-azul-escuro` #14124d, `lev-azul-claro` #3a3aa8, `lev-ouro` #d99a2b, `lev-fundo` #f5f5f9, `lev-verde`, `lev-vermelho`.
- Cabeçalho dos módulos (`CabecalhoModulo`): barra clara e limpa, **sem a marca**: ☰ (menu do Lev) à esquerda, título ou troca de mês no centro, ⋮ (ações da tela) à direita; seta de voltar ao lado do ☰ nas telas internas. Números e gráfico ficam num card logo abaixo da barra. Detalhes em `modulos.md`, seção 11. A home e o login continuam com a marca.
- **Temas claro e escuro** (`lib/tema.ts`, `hooks/useTema.ts`, `SeletorTema`): automático (segue o aparelho) por padrão, com Claro e Escuro no menu ☰; a escolha fica no aparelho (`localStorage`), sem tabela. A classe `dark` vai no `<html>` (script no `<head>` do layout, para não piscar). **Use sempre os tokens, nunca cor fixa:** `bg-lev-card` (no lugar de `bg-white`), `bg-lev-fundo`, `text-lev-destaque` (no lugar de `text-lev-azul`), `text-lev-verde`/`text-lev-vermelho` e a escala `zinc` (que o tema escuro remapeia em `app/globals.css`). `bg-lev-azul` + `text-white` continua valendo para botões. O teste `tests/padrao-visual.test.ts` barra `bg-white` e `text-lev-azul`.
- O teste `tests/padrao-visual.test.ts` barra os desvios.

## Testes

- Unidade e componentes: Vitest + happy-dom + Testing Library (`npm run test:run`). O teste fica ao lado do arquivo (`x.ts` e `x.test.ts`).
- Ponta a ponta: Playwright (`npm run test:e2e`); os que dependem do Supabase só rodam na máquina do Célio.
- Antes de qualquer PR: `npm run lint`, `npm run typecheck`, `npm run test:run` e `npm run build`.
- Para o build local sem as variáveis reais: `NEXT_PUBLIC_SUPABASE_URL=https://x.supabase.co NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_x SUPABASE_SERVICE_ROLE_KEY=x npm run build`.

## Receitas

### Adicionar uma aba ou tela em Contas
1. Regra pura em `lib/financas/<tema>.ts` com teste (`montarPainelX`).
2. Se precisar de dados novos: função em `services/financas-repo.ts` (leitura com o cliente do usuário).
3. Loader `components/ContasX.tsx` (servidor: `obterUsuarioAtual`, services, regra pura).
4. Componente de desenho `components/PainelX.tsx` + teste.
5. Página `app/contas/x/page.tsx` com `<Suspense fallback={<EsqueletoContas />}>`.
6. Incluir a aba em `components/BarraAbas.tsx` (preserva `?mes=`).

### Adicionar uma gravação (ex.: nova configuração)
1. Migration da tabela, RLS só de `select` para membro com `aal2`, teste em `supabase/tests/`.
2. Regra e validação em `services/personalizacao.ts` (via interface `PersonalizacaoRepo`, testável sem rede); validadores puros em `lib/financas/validar.ts`.
3. Implementação no `services/personalizacao-repo.ts` (cliente admin).
4. Ação em `app/contas/acoes.ts` usando `executar(...)` (confere login e revalida `/contas`).
5. Hook de tela (`useEnvioSaude` serve para formulários simples) e componente.

### Criar uma migration
1. Arquivo em `supabase/migrations/AAAAMMDDHHMMSS_nome.sql`; nada destrutivo (o teste barra).
2. Mostrar o SQL ao Célio e esperar **"pode aplicar"**. Só então `apply_migration`.
3. Rodar `get_advisors`, conferir a contagem das tabelas e rodar o teste de RLS.
4. Renomear o arquivo para a versão que o Supabase registrou (`list_migrations`).

### Nova ferramenta na home
Incluir em `lib/ferramentas.ts` (`icone` com o nome de um ícone de `components/icones-lista.ts`; `disponivel: true` e `href` só quando a tela existir). A home a mostra sozinha, no card "Ferramentas".

### Fluxo de PR
Branch a partir da anterior se houver dependência; commit com as linhas `Co-Authored-By` e `Claude-Session`; PR pela API REST (`gh pr create` falha aqui):
`gh api repos/celioNascimento/lev/pulls -f title=... -f head=... -f base=... -f body=...`. Perguntar "pode empurrar?" antes do push. Quem faz o merge é o Célio, na ordem.

## Lições e armadilhas

1. **Next 16 não é o que você conhece.** Leia `node_modules/next/dist/docs/` antes de escrever código de Next (ver `AGENTS.md`).
2. **`cacheComponents` + `partialPrefetching`:** `searchParams` e a sessão só podem ser lidos atrás de `<Suspense>`. `obterUsuarioAtual` usa `connection()` por isso.
3. **Sem `Date.now()` em componente** (regra de lint `react-hooks/purity`). Use `mesDeHoje()` e `diaDeHoje()` de `lib/financas/periodo.ts`.
4. **`process.env.NEXT_PUBLIC_X` por extenso no navegador.** Ler por objeto intermediário devolve `undefined`. `lib/supabase/client.ts` cita as variáveis literalmente e há teste de regressão. Não "simplifique".
5. **`await cookies()` antes de checar variáveis** em `lib/supabase/server.ts`, senão o build falha sem variáveis.
6. **`NEXT_PUBLIC_*` entra no build:** mudou, faça Redeploy na Vercel.
7. **`execute_sql` do Supabase** devolve só o resultado da última instrução.
8. **Playwright:** usar `form p[role="alert"]` e `getByLabel(..., { exact: true })`; no ambiente do Claude, `E2E_CHROME_PATH=/usr/bin/google-chrome`.
9. **O ambiente do Claude não alcança sites externos** (Pluggy, Supabase em runtime). Dados reais só se veem na máquina do Célio ou no preview.
10. **Pluggy:** a API não lista itens (o `itemId` vem de variável da Vercel ou já está guardado em `conexoes_bancarias`); autorização vale 1 ano; parcelas futuras só aparecem depois de faturadas e a parcela só preenche após a próxima sincronização da compra (relê os últimos 15 dias).
11. **Telas com valor na tela:** `capitalize` estragou "de" no mês; use `primeiraMaiuscula`. Textos de comparação só quando há base (mês anterior > 0). Linhas com valores: `flex-wrap` + `whitespace-nowrap`.
12. **Verificar visualmente:** renderizar com `renderToString` num teste temporário e fotografar com `google-chrome --headless=new --screenshot` (apagar o teste depois).
13. **`upsert` + índice único parcial não combinam.** `regras_categoria` tem índices únicos só onde `trecho` ou `transacao_id` existe; `onConflict` falha com "no unique or exclusion constraint matching the ON CONFLICT". Use atualizar-e-criar (`gravarRegra` em `personalizacao-repo.ts`). `upsert` só em chave primária ou `unique` completo.
14. **Componente de cliente não recebe função do servidor.** Erro em produção: "Functions cannot be passed directly to Client Components" (os testes de tela não pegam, rodam tudo no navegador). Passe texto/dados (ex.: `base` em `MenuCategorias`) e monte a função dentro do cliente. `tests/props-serializaveis.test.ts` barra função obrigatória nas props de cliente usadas pelo servidor.
15. **Velocidade das telas de Contas.** O banco fica em São Paulo (`sa-east-1`), então a função da Vercel também (`"regions": ["gru1"]` em `vercel.json`, barrado por `tests/regiao-vercel.test.ts`); no padrão da Vercel (Washington) cada consulta paga uma viagem longa. Consultas que não dependem umas das outras saem juntas num `Promise.all` (veja `ContasDoMes`, `ContasCategoria` e `listarTransacoes`), nunca uma esperando a outra. Ao trocar de mês a seta pisca (`SetaDoMes`, com `useLinkStatus`) para a pessoa ver que o toque valeu. Ainda existem duas conferências de login por pedido (`proxy.ts` e `obterUsuarioAtual`), mantidas de propósito por segurança.
16. **`try/catch` em componente de servidor engole erros internos do Next** (`redirect`, `notFound` e sinais de API dinâmica), como explica `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/unstable_rethrow.md`. Dentro do `catch`, chame `unstable_rethrow(erro)` antes de tratar o erro (ver `BarraAbasContas`), e mantenha `obterUsuarioAtual()` e `criarClienteServidor()` fora do `try`.
