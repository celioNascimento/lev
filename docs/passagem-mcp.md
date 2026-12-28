# Levia – passagem: conector do Claude (servidor MCP), 28/12/2026

Complementa `passagem-muse.md` e as passagens do Muse (agenda, orçamento, gasto, veículos). **Status: PRs 1 (#353) a 5 (#357) mescladas. PR 6 (documentação e LGPD) feita. As migrations `conexoes_mcp`, `mcp_contador`, `mcp_pedidos` e `mcp_escritas` e a configuração do OAuth no Supabase esperam o "pode aplicar" do Célio.**

## Pedido do Célio (28/12)
Ligar o Claude ao Levia para **ler e alterar** dados, pensando no Levia como um app que pode virar comercial.

## Decisões do Célio (28/12)
- **Interface:** servidor MCP remoto dentro do próprio Levia (`/api/mcp`, mesma Vercel), adicionado no Claude como conector personalizado. Reaproveita os leitores, as listas brancas e os pedidos do Muse.
- **Quem usa:** cada adulto conecta o próprio Claude (o Célio e a Giselle hoje; qualquer pessoa no futuro).
- **Login:** OAuth pelo servidor OAuth 2.1 do Supabase, com tela de consentimento no Levia (senha + código). O conector personalizado do Claude exige OAuth; a chave fixa em cabeçalho ainda é beta para poucas contas.
- **Escrita:** compras, tarefas e lembretes do Quadro entram **direto**. Gasto, conta a pagar, compromisso (com ou sem custo) e veículo (km, abastecimento, serviço, vencimento) viram **pedido** que a pessoa confirma no Levia, como no Muse.
- **Exclusões:** as mesmas do Muse (presente oculto, dados e datas de menores, pedidos dos filhos, valores de investimentos, CNH).
- **Endereço:** o da Vercel; a proteção de deploy está desligada. Se um dia trocar para domínio próprio, cada pessoa conecta de novo.

## PR 1 (esta): `lib/mcp/`, só regras puras com testes
| Arquivo | O que faz |
|---|---|
| `permissao.ts` | Permissão da conexão: `leitura` ou `leitura_e_escrita`, escolhida na tela de consentimento e guardada na conexão (não no token). Valor estranho vira leitura. Textos da tela. |
| `acesso.ts` | `podeAtender`: só adulto, com 2º fator (aal2), fora do tablet, sem senha provisória, termos aceitos, sem exclusão agendada, com casa e com a conexão ativa. Textos curtos da recusa, sem dado. |
| `ferramentas.ts` | Catálogo: 17 de leitura, 9 pedidos e 6 diretas, com entrada fechada (`additionalProperties: false`) e dicas MCP. Os pedidos usam os mesmos campos das rotas do Muse (o teste confere). Conexão só de leitura nem vê as de escrita. |
| `entradas.ts` | Validação das escritas diretas com as regras do Quadro (`lib/quadro`): só os campos do catálogo, sem letras invisíveis, tarefa e lembrete sempre da própria pessoa (sem responsável, matéria nem privada), marcar só o que é dela. |
| `quadro.ts` | O que sai do Quadro: lista branca de compras, tarefas e lembretes; nada de filho ou tablet; privada de outro adulto fica de fora. |
| `limite.ts` | Reaproveita os limites do Muse (60 chamadas por minuto; pedidos: 5 pendentes e 10 por hora) e põe 30 escritas diretas por hora por conexão. |
| `origem.ts` | Marca `origem = 'claude'` e o selo "via Claude"; o Claude só propõe excluir o que entrou por pedido dele. |

## PR 2: login OAuth (consentimento e Aplicativos conectados)
| Arquivo | O que faz |
|---|---|
| `lib/mcp/consentimento.ts` | Caminho `/oauth/consentimento`, leitura do `authorization_id`, como ele passa pela senha e pelo código (`buscaParaOLogin`, `destinoAposLogin`, sem abrir redirecionamento para fora), endereço de volta só https ou http no próprio aparelho, conferência do endereço final, nome do cliente limpo e aviso quando o pedido diz ser do Claude e volta para outro lugar. Limite de 5 conexões ativas. |
| `services/conexoes-mcp.ts` (+ `-repo.ts`) | Carregar, aprovar e recusar o consentimento; listar e desligar. Só adulto com código, conta em dia e casa Família. Aprovar confere tudo de novo no servidor; se guardar a conexão falhar, revoga a aprovação. Desligar revoga no Supabase antes de marcar. |
| `supabase/migrations/20261228130000_conexoes_mcp.sql` | Tabela `conexoes_mcp` (RLS ligado, sem política, só o servidor): dono, casa, `client_id`, nome, host de volta, permissão, datas. Uma ativa por pessoa e cliente. Teste em `supabase/tests/rls_conexoes_mcp.sql`. |
| `app/oauth/consentimento` | A tela: quem pede, para onde volta, "Só leitura" (marcada) ou "Leitura e escrita", o que nunca sai, Permitir e Recusar. |
| `app/seguranca/conexoes` | Configurações > Aplicativos conectados: lista e Desligar com confirmação. |
| `proxy.ts`, `useEntrar`, `useVerificacao` | O id do pedido atravessa a senha e o código e a pessoa volta ao consentimento. |
| `lib/privacidade/exportacao.ts` | `conexoes_mcp` entra em "Meus dados". |

Decisões técnicas: o servidor OAuth do Supabase não tem escopos próprios, por isso a permissão fica na conexão. A rota MCP (PR 3) acha a conexão pelo `client_id` do token e pelo dono. O exemplo da documentação do Supabase mostra token OAuth com `aal1`; por isso o 2º fator é exigido na tela de consentimento, e a PR 3 confere a conexão (feita com código), não o `aal` do token.

### O que o Célio faz no Supabase da homologação (só com "pode aplicar")
1. Aplicar a migration `20261228130000_conexoes_mcp` e rodar `supabase/tests/rls_conexoes_mcp.sql` (esperado na primeira linha do arquivo).
2. Authentication > OAuth Server: ligar o servidor OAuth 2.1 (beta), **Authorization Path** = `/oauth/consentimento`, e ligar o registro dinâmico de clientes, se a opção aparecer.
3. Authentication > URL Configuration: conferir que a **Site URL** é o endereço da Vercel da homologação (a tela de consentimento fica em Site URL + caminho).
4. Não precisa trocar as chaves de assinatura agora: elas só são exigidas para o escopo `openid`, que o conector não vai pedir.

## PR 3: o servidor MCP, só leitura
| Arquivo | O que faz |
|---|---|
| `app/api/mcp/route.ts` | O servidor: um POST por mensagem, JSON-RPC, sem sessão e sem streaming (GET e DELETE = 405). Sem token: 401 com `WWW-Authenticate` apontando `/api/mcp/recurso`. Fora da barreira de login (`lib/auth/rotas.ts`). |
| `app/api/mcp/recurso/route.ts` | Documento do recurso protegido (RFC 9728): `resource` = `<base>/api/mcp`, servidor de autorização = `<URL do Supabase>/auth/v1`. |
| `lib/mcp/protocolo.ts` | initialize (versões 2025-11-25, 2025-06-18 e 2025-03-26), ping, tools/list, tools/call; confere a entrada contra o esquema do catálogo. |
| `lib/mcp/recurso.ts` | Endereço público (`MCP_URL_PUBLICA` na Vercel, ou o host do pedido), emissor do Supabase, documento, desafio e leitura do token (só no cabeçalho). |
| `services/mcp-acesso.ts` (+ `mcp-verificador.ts`) | Token conferido no Supabase (`getClaims`); exige `client_id` (token de sessão do app não serve); acha a conexão ativa; mesmas barreiras do Muse; casa precisa ser a mesma da conexão; 60 chamadas por minuto (`mcp_contador`); grava o último uso a cada 10 min. |
| `services/mcp-leituras.ts` | As 15 leituras: as 12 do Muse (mesmos leitores, mesma lista branca) e as 3 do Quadro (compras, tarefas, lembretes). `ver_pedido` e `ver_compromissos_criados_pelo_claude` chegam com os pedidos (PR 4). |
| `services/mcp-servidor.ts` | Lista só o que a conexão pode usar e já está pronto; erro de uso volta como texto para o Claude; falha interna sem detalhe. |
| `supabase/migrations/20261228140000_mcp_contador.sql` | Contador por conexão e minuto (RLS ligado, sem política). Teste em `supabase/tests/rls_mcp_contador.sql`. |
| `components/AplicativosConectadosServidor.tsx` | Mostra o endereço para colar no Claude. |

### Para testar (depois do merge e dos passos no Supabase)
1. Aplicar também `20261228140000_mcp_contador` e rodar `supabase/tests/rls_mcp_contador.sql`.
2. Opcional: cadastrar `MCP_URL_PUBLICA` na Vercel com o endereço fixo da homologação (sem ela, vale o endereço que chega no pedido).
3. No Claude: Configurações > Conectores > adicionar conector personalizado com o endereço que aparece em Configurações > Aplicativos conectados. Entrar com senha e código, escolher a permissão e permitir.
4. Perguntar: "o que pede atenção no Levia?", "como está o mês?", "o que falta comprar?".

## PR 4: pedidos que a pessoa confirma no Levia
O Claude usa a MESMA fila e as MESMAS regras dos pedidos do Muse: mesmas validações, mesmo "pedido igual", 5 pendentes e 10 por hora (por conexão), 24 horas de validade. Nada é gravado antes de o dono da conexão tocar em Confirmar, com senha e código.

| Arquivo | O que faz |
| --- | --- |
| `supabase/migrations/20261228150000_mcp_pedidos.sql` | `muse_pedidos` ganha `origem` ('muse' ou 'claude') e `conexao_id`; `chave_id` aceita nulo, com check que amarra cada origem ao seu dono. `quadro_compromissos.origem` passa a aceitar 'claude'. Teste em `supabase/tests/rls_mcp_pedidos.sql`. |
| `services/muse-pedidos-repo.ts` | `criarPedidosRepo(db, PEDE_O_CLAUDE)` usa a coluna `conexao_id` e a origem 'claude'. O Muse segue igual (não manda a origem; o banco preenche). |
| `services/mcp-pedidos.ts` | As 9 ferramentas de pedido (cada uma chama a regra do Muse), `ver_pedido` (só os desta conexão) e `ver_compromissos_criados_pelo_claude`. |
| `services/mcp-ferramentas.ts` | Junta leituras e pedidos e decide quem atende cada ferramenta. |
| `services/muse-decisoes.ts`, `services/muse-decisoes-repo.ts`, `lib/muse/pedidos-dono.ts` | Confirmar cria o compromisso com a origem do pedido; o Claude só exclui o que entrou por pedido dele (e o Muse, o dele). O pedido do Claude aparece com o selo "via Claude". O repo lê `*` para a tela continuar funcionando antes da migration. |
| `components/PedidosDoMuse.tsx`, `PedidosDoMuseServidor.tsx`, `MenuLev.tsx`, `lib/home/faixa.ts`, `lib/home/fontes.ts` | A tela, o menu e a tela inicial passam a dizer "Pedidos para confirmar"; o item do Claude diz "Claude propõe". O endereço continua `/pedidos-do-muse`. |
| `components/QuadroAgenda.tsx`, `services/quadro-repo.ts`, `services/quadro-agenda.ts` | Selo "via Claude" na agenda; o Claude não cria compromisso de filhos. |

### Ordem de aplicar
1. `20261228130000_conexoes_mcp`, `20261228140000_mcp_contador` e `20261228150000_mcp_pedidos`, nessa ordem, cada uma com o seu teste de RLS.
2. Sem a `mcp_pedidos`, o Muse e a tela de pedidos seguem funcionando; só os pedidos do Claude falham.

### Ficou de fora (de propósito)
- Aviso no celular quando o Claude propõe: a pessoa está conversando com o Claude, e o pedido já aparece na tela inicial. Se quiser, entra depois com uma preferência própria ("Avisos do Claude"), para não misturar com a do Muse.

## PR 5: compras, tarefas e lembretes direto no Quadro
Decisão do Célio: estes três entram na hora, sem confirmação. Cada ferramenta valida a entrada com `lib/mcp/entradas.ts` (só os campos do catálogo) e grava pelas MESMAS funções do app (`adicionarCompra`, `marcarCompra`, `criarTarefa`, `marcarTarefa`, `criarLembrete`, `marcarLembrete`), com as mesmas regras: lista cheia, só quem recebeu marca como feito, tarefa de adulto fecha ao marcar, lembrete que repete vai para a vez seguinte. Nada apaga.

| Arquivo | O que faz |
| --- | --- |
| `services/mcp-quadro.ts` | As 6 ferramentas diretas. Tarefa e lembrete nascem sempre para a pessoa conectada. Entrada errada não gasta o limite. |
| `services/mcp-quadro-repo.ts` | Os repositórios do Quadro com o cliente de serviço, presos à casa da conexão (papel adulto, já conferido no login); membros pelo serviço; contador de mudanças. |
| `supabase/migrations/20261228160000_mcp_escritas.sql` | Teto de 30 mudanças por hora por conexão (mesmo desenho do `mcp_contador`). Teste em `supabase/tests/rls_mcp_escritas.sql`. |

### Ordem de aplicar (todas)
`20261228130000_conexoes_mcp`, `20261228140000_mcp_contador`, `20261228150000_mcp_pedidos` e `20261228160000_mcp_escritas`, nessa ordem, cada uma com o seu teste de RLS. Sem a `mcp_escritas`, só as escritas diretas do Claude falham.

## Próximas PRs (empilhadas; o Célio faz o merge)
2. **(feita, ver acima) Login OAuth:** ligar o servidor OAuth 2.1 e o registro dinâmico de clientes no Supabase da homologação (**só com "pode aplicar"**; conferir antes que as chaves de assinatura não derrubam as sessões abertas), tela de consentimento (componente, hook, service), tabela de conexões com a permissão e tela em Configurações para ver e desconectar. Conferir se o token sai com aal2; se não sair, a rota identifica a pessoa pelo token e lê com o cliente de serviço e a lista branca, como no Muse.
3. **(feita, ver acima) Ferramentas de leitura:** `/api/mcp` (JSON-RPC escrito à mão, sem dependência nova, sem estado), documento do recurso protegido e resposta 401 que leva o Claude ao login.
4. **(feita, ver acima) Pedidos:** as 9 ferramentas de pedido (a 10ª, `propor_valor_da_conta`, veio depois, em `passagem-contas-valor-do-mes.md`); migration para aceitar `origem = 'claude'` e guardar a conexão no pedido (**só com "pode aplicar"**); telas de confirmação mostram "via Claude".
5. **(feita, ver acima) Quadro direto:** as 6 ferramentas diretas.
6. **(feita) Documentação e LGPD:** `lgpd-inventario.md` (Anthropic como destinatária e origem de dado), `modulos.md`, `arquitetura.md`.
7. **Teste real:** cada pessoa adiciona o endereço `/api/mcp` no Claude como conector personalizado.

## Em aberto
- [ ] Tarefa ou lembrete para outro adulto (hoje só para a própria pessoa).
- [ ] Texto da política de privacidade com a Anthropic como destinatária (advogado).
- [ ] Domínio próprio antes de abrir ao público, para ninguém precisar conectar de novo.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; "pode empurrar?" antes do push; o Célio faz o merge.
