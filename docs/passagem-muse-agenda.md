# Levia – passagem: Muse cria e exclui compromissos, com confirmação no Levia (12/12/2026)

Complementa `passagem-muse.md` (leitura, na main) e `passagem-quadro-da-familia.md`. **Status: PR 1 (regras puras), PR 2 (migration, aplicada na homologação), PR 3 (serviço, rotas, lista branca, OpenAPI e escopo da chave, mesclada) e PR 4 (telas, mesclada) e PR 5 (documentação e LGPD) prontas. Falta o teste real no Muse (PR 6) e o texto da política de privacidade.** É a "2ª etapa" prevista em `passagem-muse.md`, só para a agenda (compromissos).

## Pedido do Célio (12/12)
Poder **criar e excluir compromisso através do Muse**.

## Decisões do Célio (12/12)
- **Confirmação:** o Muse **propõe**; o pedido fica pendente e só vale depois que o Célio toca em **Confirmar** no Levia. O Muse nunca grava o compromisso direto.
- **Chave:** o escopo é escolhido **ao gerar**: "só leitura" ou "leitura e agenda". A chave atual continua só leitura.
- **Excluir:** só compromissos **que o próprio Muse criou** (os criados no app, por ele ou pela Giselle, nunca).
- **Campos ao criar:** título, dia, hora (início e fim) e local. **Sem repetição, sem convidados escolhidos, sem "só adultos"**: fica para a família toda (`para_todos`).
- **Onde confirmar:** faixa na home (parte de urgência de "O que pede atenção") **e** lista com Confirmar e Recusar. (15/12: a lista saiu de Configurações > Muse e ganhou tela própria, `/pedidos-do-muse`; ver `passagem-muse-telas.md`.)
- **Quem confirma:** **só o dono da chave**; a Giselle não vê nem aprova.
- **Validade do pedido:** 24 horas.
- **Identificação:** selo **"via Muse"** no compromisso.
- **Limites confirmados (12/12):** no máximo 5 pedidos pendentes por chave e 10 pedidos de escrita por hora; mesmo pedido repetido enquanto pendente devolve o existente; dia no passado é recusado; o widget Android não mostra pedidos do Muse; os outros adultos veem só o selo "via Muse" (sem o nome de quem confirmou).

## Como funciona
A **chave do Muse nunca escreve no Quadro**: só grava um *pedido pendente*. Quem cria ou apaga é o Célio, no app, com a sessão dele (senha + código, RLS valendo), pelas funções que já existem (`criarCompromisso`, `apagarCompromisso` em `services/quadro-agenda.ts`).
- **Criar:** Muse chama a rota → Levia valida (`validarPedidoDeCriar`: regras do Quadro + só os 5 campos + dia não passado + invisíveis trocados por espaço) → grava pedido pendente → Muse recebe "aguardando confirmação" → Célio vê a faixa → Confirmar → o app cria o compromisso como ele (`compromissoDoPedido`: família toda, sem repetição; o criador também responde) com origem `muse`.
- **Excluir:** Muse lista os compromissos futuros criados por ele → propõe excluir um → pendente → Confirmar → o app confere de novo que existe, é da casa e tem origem `muse` (`podeExcluirPeloMuse`) → apaga.

## O que a PR 1 já entrega (`lib/muse/agenda-pedidos.ts`)
Escopo da chave (`escopoDaChave`: só `agenda` dá poder, qualquer outro valor vira leitura), validade de 24 h, limites (`podeCriarPedido`), validação dos pedidos de criar e excluir, `podeExcluirPeloMuse`, situação do pedido (`situacaoDoPedido`: dado ilegível ou decisão estranha vira expirado), quem decide (`podeDecidirPedido`: só o dono, adulto, com 2º fator, pendente) e pedido repetido (`acharPedidoIgual`). Tudo falha fechada. `INVISIVEIS` passou a ser exportado de `lib/muse/chave.ts`.

## Rotas (PR 3, feitas; só chave com escopo "agenda", chave só leitura recebe 403 `chave-sem-escopo`)
| Rota | O que faz |
|---|---|
| `POST /api/muse/agenda/pedidos` | propõe criar (`titulo`, `dia` AAAA-MM-DD, `horaInicio`, `horaFim`, `local`) |
| `GET /api/muse/agenda/criados-pelo-muse` | compromissos futuros criados pelo Muse (id, título, dia, hora) |
| `POST /api/muse/agenda/pedidos-exclusao` | propõe excluir (`compromissoId`) |
| `GET /api/muse/agenda/pedidos/{id}` | situação: pendente, confirmado, recusado, expirado |

## Dados (PR 2; migration `20261212240000_muse_agenda.sql` APLICADA na homologação em 12/12 com "pode aplicar" do Célio)
- `chaves_muse.escopo` (`leitura` | `agenda`, padrão `leitura`).
- `quadro_compromissos.origem` (nulo ou `muse`). **Altera tabela existente.**
- `muse_pedidos` (RLS ligado, a chave só insere; o dono lê e decide pelo app): `id`, `chave_id`, `user_id`, `casa_id`, `acao`, dados do compromisso ou `compromisso_id`, `criado_em`, `expira_em`, `decidido_em`, `decisao`. Sem IP. Decidido ou expirado é apagado em 30 dias (`RETENCAO_PEDIDO_DIAS`).

## Como as rotas respondem (PR 3)
- `POST` criar: 201 pedido novo; 200 se já existe pedido igual pendente (devolve o existente); 400 `pedido-invalido` com `detalhe` fixo; 429 `limite-de-pedidos` (5 pendentes ou 10 na última hora). Corpo até 4 KB, só os campos permitidos.
- `POST` excluir: 404 `nao-encontrado` igual para compromisso inexistente, de outra casa ou criado no app (não revela qual).
- `GET pedidos/{id}`: só pedido da própria chave; outro caso = 404.
- Quem manda são sempre a chave, a pessoa e a casa da chave; nunca o corpo. A chave nunca grava no Quadro.
- Arquivos: `services/muse-pedidos.ts` (regras), `services/muse-pedidos-repo.ts` (banco, cliente de serviço), `services/muse-rotas.ts` (escopo e corpo), `app/api/muse/agenda/*`. `muse_pedidos` entra em "Meus dados" (`lib/privacidade/exportacao.ts`, grupo conta).
- Limite de pendentes não é atômico (duas chamadas simultâneas podem passar de 5 por 1 ou 2); aceito, pois o dono confirma tudo.

## Telas (PR 4, feitas; sem migration)
- **Gerar chave com escopo** (Configurações > Muse): duas opções, "Só leitura" (já marcada) e "Leitura e agenda", com o aviso "O Muse só propõe. Nada entra na agenda sem você confirmar aqui." A lista de chaves mostra o escopo de cada uma. A chave que já existia continua só leitura.
- **Pedidos do Muse** (desde 15/12 na tela própria `/pedidos-do-muse`; antes ficavam em Configurações > Muse, acima das chaves): cada pedido mostra o texto inteiro (título, dia, hora, local), até quando vale e o aviso "Todos da família, inclusive os filhos, vão ver este compromisso" (criar) ou "O compromisso será apagado para toda a família" (excluir). Botões Confirmar e Recusar.
- **Faixa da home:** nova fonte `muse` ("Pedidos do Muse"), só para adulto, que a pessoa pode desligar em Organizar a faixa (quem desligar ainda vê o pedido em Configurações > Muse). Entra como "pede resposta agora". **O widget Android não recebe**: `lerItensDaHome` só inclui a fonte com `incluirMuse: true`, que só a tela inicial do site passa.
- **Selo "via Muse"** no cartão do compromisso no Quadro, para todos que veem o compromisso (sem o nome de quem confirmou).

### Como confirmar e recusar (`services/muse-decisoes.ts`)
- Só o **dono do pedido**, adulto com senha + código (`podeDecidirPedido`), pela sessão (`app/seguranca/muse/pedidos-acoes.ts`). A leitura e a gravação de `muse_pedidos` usam o cliente de serviço, sempre com o `user_id` da sessão.
- **Confirmar criar:** confere de novo o pedido (`validarPedidoDeCriar`, dia passado recusa), confere que a casa do pedido é a casa atual, **grava a decisão antes** (só um toque ganha, condição `decisao is null` e dentro da validade) e cria com `criarCompromisso(..., 'muse')` (família toda, sem repetição, `origem = 'muse'`, o criador também responde). Se criar falhar, o pedido **volta a pendente**.
- **Confirmar excluir:** confere que o compromisso existe, é da casa e tem `origem = 'muse'` (`podeExcluirPeloMuse`), grava a decisão e apaga com `apagarCompromisso`. Compromisso que sumiu ou foi criado no app: só dá para recusar.
- **Recusar:** só grava `recusado`.
- `criarCompromisso` ganhou o 4º parâmetro `origem` (`'muse'`), que só este serviço passa; a ação do navegador (`criarCompromissoAcao`) nunca o recebe.

## Plano de PRs (empilhadas; Célio faz o merge)
1. **Regras puras com testes (feito).** 2. Migration (aplicada na homologação). 3. **Serviço, rotas, lista branca, OpenAPI e escolha de escopo na chave (feito; sem tela ainda).** 4. **Telas (feito): escopo ao gerar a chave, lista de pedidos, confirmar/recusar com `origem='muse'`, fonte na faixa da home e selo.** 5. **Documentação (feito): `lgpd-inventario.md` (`muse_pedidos`, `origem`, retenção, Meta como origem de dado), `passagem-muse.md`, `modulos.md`, `arquitetura.md`, `passagem.md`.** 6. Teste real no Muse.

## Em aberto
- [ ] Editar compromisso pelo Muse: fora desta etapa (só criar e excluir).
- [ ] O Muse não recebe aviso ativo do Levia; ele precisa perguntar a situação pela rota `pedidos/{id}`.
- [ ] Texto da política de privacidade (Meta como destinatária **e** origem de dado que entra na agenda); ver `lgpd-inventario.md`, seção 3.5.
- [ ] Compromisso criado pelo Muse é para a família toda, então filhos o veem; o texto é mostrado inteiro ao Célio antes de confirmar.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; "pode empurrar?" antes do push; commits com `Co-Authored-By` e `Claude-Session`.

## Aviso no celular (13/12)
Quando o Muse propõe algo (criar, excluir, conta a pagar), o dono da chave recebe um aviso na hora. Ver `passagem-avisos-muse.md`.
