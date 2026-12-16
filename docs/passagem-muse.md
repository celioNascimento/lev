# Levia – passagem: Muse (agente da Meta) conectado ao Levia, só leitura (atualizada em 12/12/2026)

Complementa `arquitetura.md` e `passagem-widget-android.md` (o `/api/widget` foi o modelo). **Status: código das PRs 1 a 4 na `main` (#255 a #259); migrations aplicadas na homologação. A 2ª etapa (criar e excluir compromissos com confirmação) está em `passagem-muse-agenda.md`; a 3ª (orçamento, custo no compromisso e conta a pagar proposta) está em `passagem-muse-orcamento.md`; a 4ª (gasto proposto pelo Muse) está em `passagem-muse-gasto.md`; a 5ª (km, abastecimento, serviço e vencimento de veículo propostos pelo Muse, PRs #306 a #308) está em `passagem-muse-veiculos-escrita.md`. Falta o teste real no Muse e o texto da política de privacidade.**

## O que é o Muse (conferido na web em 12/12)
- Agente pessoal da Meta, lançado em 08/09/2026. Roda numa máquina virtual na nuvem da Meta e age nos apps conectados.
- A lista de conectores é da Meta e não há portal para terceiros adicionarem o seu. Mas o Muse escreve e roda a própria integração para qualquer serviço com **API pública, CLI ou servidor MCP**, a partir de um link (documento OpenAPI ou URL do MCP). A chave fica no cofre de credenciais do Muse.
- Como ele roda na nuvem da Meta, **o Levia precisa estar numa URL pública** (a Vercel serve; um servidor local não).
- Existe também o Muse Connectors (candidatura para entrar na lista oficial). Fica para se o Levia abrir ao público.
- A API de modelo da Meta (Muse Spark) é outra coisa: seria o Muse dentro do Levia. Em prévia, só EUA. Fora desta entrega.

## Decisões do Célio (12/12)
- **Objetivo:** consultar, lançar gastos e receber resumos/avisos. **Agora: só leitura.** Lançar gasto fica para a 2ª etapa.
- **Módulos:** contas a pagar, mês e saldos, quadro e datas da família.
- **Quem usa:** só o Célio (uso pessoal). **Atualizado em 16/12:** passa a ser **cada adulto da casa, com a própria chave** (a Giselle já tem a dela). Cada Muse lê só o que a chave dele permite; os avisos de compromisso são sempre endereçados à dona da chave. Ver `passagem-muse-avisos-adultos.md`.
- **Avisos: os dois lados.** O Levia avisa pelo push que já existe; o Muse pode mandar o resumo por iniciativa dele (a conferir se o Muse agenda tarefas).
- **Autenticação:** chave pessoal só leitura (gerada no Levia, mostrada uma vez, com validade, revogável). **Interface:** API REST + documento OpenAPI (não MCP).
- **Fica de fora (nada disso sai do Levia):** presente oculto, dados e datas de menores, pedidos dos filhos e valores de investimentos. Veículos estavam fora e passaram a sair em 13/12, só da Família e em campos limitados (`passagem-muse-saude-veiculos.md`).
- **Suposições confirmadas (12/12):** validade 30 dias (teste 7), no máximo 2 chaves ativas por pessoa; "menor" = qualquer pessoa com papel de filho na casa, inclusive o tablet; limite de 60 pedidos por minuto por chave, contado no banco.

## Por que chave pessoal e não sessão como a do widget
O Muse não faz login com senha + código e não renova token de uso único. A chave **não é uma sessão do Supabase**, então o RLS não vale nas leituras do Muse: o servidor lê com o cliente admin depois de descobrir, pela chave, quem é a pessoa e qual é a casa Família. É o risco que `passagem-widget-android.md` recusou para o widget; aqui é aceito porque:
- uso pessoal e só leitura, sem escrita nenhuma;
- **lista branca de campos** (o que não está na lista não sai), com teste que falha se um campo novo sair sem estar na lista;
- filtros de exclusão em código puro e testado (`lib/muse/exclusoes.ts`), aplicados **antes** de montar a resposta; papel desconhecido conta como menor (falha fechada);
- toda consulta filtra por `casa_id` e pelo usuário da chave, nunca por parâmetro do pedido;
- qualquer dúvida (chave desconhecida, revogada ou expirada, pessoa que deixou de ser adulto, casa trocada, conta bloqueada, termos não aceitos, exclusão agendada) responde só um código de erro e **nenhum dado**.

## Rotas (todas `GET`, `Cache-Control: no-store`, `Authorization: Bearer <chave>`)
| Rota | Entrega | Código |
|---|---|---|
| `/api/muse/atencao` | atrasado, hoje e próximos 7 dias (contas, compromissos, tarefas, lembretes, aniversários de adultos) | `app/api/muse/atencao`, `services/muse-leitores.ts` |
| `/api/muse/mes?mes=AAAA-MM` | entrou, gastou (sem a fatura), faturaDoMes, faturaPaga, sobrou (= entrou − gastou − faturaDoMes) e faturaEmAberto (0 se já paga); sem investimentos e sem presente oculto. Padrão: mês atual | `app/api/muse/mes` |
| `/api/muse/contas-a-pagar?mes=AAAA-MM` | lista do mês: pendentes, pagas, atrasadas | `app/api/muse/contas-a-pagar` |
| `/api/muse/agenda?dias=N` | compromissos, tarefas, lista de compras e datas de adultos. Padrão 7 dias, máximo 31 | `app/api/muse/agenda` |
| `/api/muse/orcamentos?mes=AAAA-MM` | uma linha por teto (categoria e subcategorias com teto): grupo, sub, teto, gasto, percentualUsado, restante. Só agregado | `app/api/muse/orcamentos` |
| `/api/muse/gastos-por-categoria?mes=AAAA-MM` | total por categoria e subcategoria. Sem lançamento individual, descrição, nota nem tag | `app/api/muse/gastos-por-categoria` |
| `/api/muse/previsao?meses=N` | por mês futuro: entra, sai e sobra. Projetos fora | `app/api/muse/previsao` |
| `/api/muse/orcamentos/impacto` | "cabe no orçamento?" para categoria, valor e mês (o Levia calcula; nada é gravado) | `app/api/muse/orcamentos/impacto` |
| `/api/muse/saude` | Saúde financeira do mês, a da aba Saúde: gastoPct, projecaoPct, ritmo, reservaMeses e reservaFaixa (sem saldo), cartaoPctRenda, cartaoParcelasFuturas, conferirPendentes (só a contagem), orçamentos perto/estourados e os 5 mais usados. Ver `passagem-muse-saude-veiculos.md` | `app/api/muse/saude`, `services/muse-saude-leitor.ts` |
| `/api/muse/veiculos` | Veículos ativos da Família: apelido, tipo, ano, km, consumo, vencimentos, manutenção, gasto do mês e do ano e custo por km. Sem placa, marca, modelo, valor de compra, CNH nem compra individual | `app/api/muse/veiculos`, `services/muse-veiculos-leitor.ts` |
| `/api/muse/avisos` | **Avisos pendentes** de compromissos que outro adulto marcou, alterou ou cancelou para o dono da chave (máx. 20, mais antigos primeiro). Qualquer escopo. Ver `passagem-muse-avisos-adultos.md` | `app/api/muse/avisos`, `services/muse-avisos.ts` |
| `POST /api/muse/avisos/{id}/entregue` | Marca o aviso como entregue (só escopo `agenda`; idempotente; 404 igual para aviso de outra pessoa ou inexistente) | `app/api/muse/avisos/[id]/entregue` |
| `/api/muse/openapi` | documento OpenAPI da integração (sem dado de ninguém, único que não pede chave) | `lib/muse/openapi.ts` |

Erros: 400 `pedido-invalido`, 401 `sem-chave`, 403 `chave-invalida`, 429 `muitos-pedidos` (com `Retry-After: 60`), 500 `falha-interna`. `/api/muse/*` fica fora da barreira de login em `lib/auth/rotas.ts` (como `/api/widget`); cada rota se protege sozinha pelo molde `responderMuse` (`services/muse-rotas.ts`).

## Dados (migrations aplicadas na homologação em 12/12)
- `chaves_muse` (`20261212220000`): RLS ligado, **sem política**, acesso de anon/authenticated revogado; só o servidor usa. Guarda `user_id`, `casa_id`, `nome`, `prefixo` (início `lev_muse_` + 6 letras), `hash` (SHA-256; a chave inteira nunca é guardada), `criada_em`, `expira_em`, `ultimo_uso_em` (regravado no máximo a cada 10 min), `revogada_em`. **Sem IP.** Chave revogada ou expirada fica 30 dias na lista e depois é apagada pelo servidor. A conta apagada leva as chaves junto (cascade). Já entra na exportação "Meus dados" (sem o hash).
- `muse_contador` + função `muse_contar_pedido` (`20261212230000`): uma linha por chave e por minuto, só o total; a função apaga o que tem mais de 1 hora e só o `service_role` executa.
- Chave: 32 bytes aleatórios, prefixo `lev_muse_` (ajuda detectores de segredo). Chave de teste (7 dias) só existe com `MUSE_CHAVE_DE_TESTE=sim` no servidor, nunca por escolha da tela.

## Tela (Configurações > Perfil e segurança > Muse, `/seguranca/muse`)
Só adulto, com senha + código (regra no serviço). Gerar chave com nome (mostrada **uma vez**, botão copiar, some ao tocar em "Já guardei a chave"), lista (nome, prefixo, criada, expira, último uso, estado), revogar com confirmação. Aviso: "O Muse é da Meta. Os dados que você liberar saem do Levia e vão para os servidores dela." Mostra o endereço do OpenAPI para colar no Muse.

## PRs
1. #255 `lib/muse/` puro (chave, exclusões, lista branca). 2. #256 migration `chaves_muse` + serviço. 3a. #257 rotas contas-a-pagar e agenda, OpenAPI, limite. 3b. #258 rotas mês e atenção. 4. #259 tela. **5. (esta) documentação.** 6. teste real no Muse (do Célio).

## Como o Célio conecta
1. Em Configurações > Muse, gerar a chave. **Colar a chave só no cofre de credenciais do Muse, nunca no chat.**
2. Pedir ao Muse: "Crie uma integração com o Levia. O documento OpenAPI está em `<URL>/api/muse/openapi`. Use a chave que vou informar no cofre; só leitura." Manter a aprovação ligada.
3. Testar: "o que pede atenção no Levia?", "como está o mês?", "o que vence esta semana?".

## 2ª etapa (feita em `passagem-muse-gasto.md`): lançar gasto
Só depois da leitura aprovada. Desenho provisório: o Muse **propõe** o gasto e ele só entra depois do Célio confirmar no Levia (escrita nunca direta). Exige rota de escrita, chave com escopo separado e nova rodada de decisões.

## Avisos entre adultos (16/12; PRs 1 a 4 em `passagem-muse-avisos-adultos.md`)
O Levia **não chama o Muse**: guarda um aviso pendente (`muse_avisos`) para cada adulto envolvido, e o Muse de cada pessoa consulta só os dela e marca como entregue. Compromisso marcado "para" outro adulto aparece para o criador só em `/api/muse/agenda` (não em `/atencao` nem nas análises). Quem criou fica fora do compromisso (sem botões e sem lembretes).

## Em aberto
- [ ] O Muse alcança a URL de homologação? A proteção de deploy da Vercel pode bloquear a máquina da Meta. Conferir antes de testar.
- [ ] O Muse agenda tarefas e manda resumo por iniciativa própria? Conferir na conta do Célio.
- [ ] Rodar `supabase/tests/rls_chaves_muse.sql` na homologação, se ainda não rodou; `muse_contador` ainda não tem teste de RLS próprio.
- [ ] Texto da política de privacidade sobre a Meta como destinatária (advogado). Ver `lgpd-inventario.md`, seção 3.5.
- [ ] Teste real com o Muse (PR 6) e ajuste do que ele estranhar.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; "pode empurrar?" antes do push; commits com `Co-Authored-By` e `Claude-Session`.
