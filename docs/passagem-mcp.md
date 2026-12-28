# Levia – passagem: conector do Claude (servidor MCP), 28/12/2026

Complementa `passagem-muse.md` e as passagens do Muse (agenda, orçamento, gasto, veículos). **Status: PR 1 (regras puras, #353) mesclada. PR 2 (login OAuth: consentimento, conexões e Aplicativos conectados) feita; a migration e a configuração do Supabase esperam o "pode aplicar" do Célio.**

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

## Próximas PRs (empilhadas; o Célio faz o merge)
2. **(feita, ver acima) Login OAuth:** ligar o servidor OAuth 2.1 e o registro dinâmico de clientes no Supabase da homologação (**só com "pode aplicar"**; conferir antes que as chaves de assinatura não derrubam as sessões abertas), tela de consentimento (componente, hook, service), tabela de conexões com a permissão e tela em Configurações para ver e desconectar. Conferir se o token sai com aal2; se não sair, a rota identifica a pessoa pelo token e lê com o cliente de serviço e a lista branca, como no Muse.
3. **Ferramentas de leitura:** `/api/mcp` (SDK oficial do MCP, Streamable HTTP, sem estado), metadados de recurso protegido e resposta 401 que leva o Claude ao login.
4. **Pedidos:** as 9 ferramentas de pedido; migration para aceitar `origem = 'claude'` e guardar a conexão no pedido (**só com "pode aplicar"**); telas de confirmação mostram "via Claude".
5. **Quadro direto:** as 6 ferramentas diretas.
6. **Documentação e LGPD:** `lgpd-inventario.md` (Anthropic como destinatária e origem de dado), `modulos.md`, `arquitetura.md`.
7. **Teste real:** cada pessoa adiciona o endereço `/api/mcp` no Claude como conector personalizado.

## Em aberto
- [ ] Tarefa ou lembrete para outro adulto (hoje só para a própria pessoa).
- [ ] Texto da política de privacidade com a Anthropic como destinatária (advogado).
- [ ] Domínio próprio antes de abrir ao público, para ninguém precisar conectar de novo.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; "pode empurrar?" antes do push; o Célio faz o merge.
