# Levia – passagem: conector do Claude (servidor MCP), 28/12/2026

Complementa `passagem-muse.md` e as passagens do Muse (agenda, orçamento, gasto, veículos). **Status: PR 1 (regras puras com testes) feita. Nada no Supabase nem na Vercel.**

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

## Próximas PRs (empilhadas; o Célio faz o merge)
2. **Login OAuth:** ligar o servidor OAuth 2.1 e o registro dinâmico de clientes no Supabase da homologação (**só com "pode aplicar"**; conferir antes que as chaves de assinatura não derrubam as sessões abertas), tela de consentimento (componente, hook, service), tabela de conexões com a permissão e tela em Configurações para ver e desconectar. Conferir se o token sai com aal2; se não sair, a rota identifica a pessoa pelo token e lê com o cliente de serviço e a lista branca, como no Muse.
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
