# Levia – passagem: Muse propõe km, abastecimento, serviço e vencimento de veículo (desenho de 13/12/2026)

Complementa `passagem-muse.md` (leitura e chave), `passagem-muse-saude-veiculos.md` (leitura de veículos), `passagem-muse-gasto.md` (molde da proposta com confirmação) e `passagem-veiculos.md` (regras do módulo).

**Status (14/12): desenho aprovado pelo Célio. PR 1 (#306), PR 2 (#307, com a migration `20261213230000_muse_pedidos_veiculo` já aplicada em `lev-homologacao`) e PR 3 (#308, confirmação + alerta "Parece já lançado", sem migration) estão mescladas na `main`. A PR 4 é esta documentação. O teste de RLS `supabase/tests/rls_muse_pedidos_veiculos.sql` ainda NÃO foi rodado: rodar no SQL Editor de homologação; esperado: tudo "ok", "negado/negada" ou 0. Falta o teste real no Muse e no celular (do Célio).**

**PR 3 (o que faz):** confirmar grava pelos mesmos serviços do app, com a sessão do Célio e só na casa Família: km = `registrarLeituraKm`; abastecimento = `registrarAbastecimentoPago`; serviço = `registrarServico`; vencimento = `renovarVencimento`. Antes de gravar, o pedido é conferido de novo (veículo ativo, da casa do pedido e visível pela sessão; regras guardadas; conta aberta e vencimento cadastrado no caso do vencimento). O gasto com valor nasce em dinheiro e é desfeito se o passo seguinte falhar; no vencimento o gasto vem antes de renovar (renovar não tem como voltar). Falhou = o pedido volta a pendente com o motivo. Alerta "Parece já lançado" em abastecimento, serviço e vencimento com valor (o do vencimento compara com o dia de hoje, quando o gasto entraria). O cartão só deixa recusar se o veículo já não existe. Testes: suíte completa 4404 passando; eslint limpo; `tsc` só com o erro antigo de `app/layout.tsx`.

## Ideia
Igual ao gasto proposto: o Muse **propõe**, o pedido fica pendente e só vira registro depois que o Célio confirma no Levia. Escrita nunca é direta. Só veículos ativos da casa Família (CNH e veículos do espaço Meu continuam fora).

## Decisões do Célio (13/12)
- **Quatro propostas:** quilometragem, abastecimento, serviço/manutenção feita e vencimento pago.
- **Segurança:** mesma chave ("Leitura e agenda"), proposta pendente. Sem chave nova e sem escopo novo.
- **Detalhes sugeridos e aprovados ("quero"):** os de abaixo (com os dois ajustes marcados "ajuste", vistos ao ler o código na PR 1).

## Regras comuns
- **Veículo:** o Muse informa só o `apelido`. Tem de casar com exatamente um veículo ativo da Família (sem diferenciar maiúscula, acento nem espaço repetido). Senão, 400 `pedido-invalido` com a lista de apelidos. Arquivado não casa. Dois com o mesmo apelido: recusa. Id do veículo nunca vem do corpo; o pedido guarda o apelido OFICIAL.
- Reaproveita sem decidir de novo: 5 pendentes e 10 pedidos por hora por chave (compartilhados com compromissos, conta e gasto); faixa na home e lista em Configurações > Muse; aviso no celular "Muse propõe" (valor só com "Mostrar valores"; nunca nota nem descrição); pedido vale 24 h; só confirma ou recusa (sem editar); só o dono da chave, adulto com 2º fator, confirma.
- Casa e pessoa vêm da chave autenticada. Campo extra no corpo = 400 com detalhe fixo (`Só apelido, km ... são aceitos.`).
- Números chegam **só como número JSON** (km inteiro, quantidade, valor com até 2 casas). Texto como "48.200" ou "1.500,00" é recusado, porque muda de sentido conforme o país.
- Pedido igual pendente devolve o existente (200) em vez de criar outro; 201 ao criar.
- **Conferência dupla:** cada regra de validação roda ao propor e de novo ao confirmar (o pedido vale 24 h e o estado do veículo pode mudar). Se falhar ao confirmar, o pedido volta a pendente com o motivo.
- Datas: hoje por padrão, até 7 dias para trás ao propor (8 ao confirmar); futuro é recusado.
- O Muse não escolhe conta: gasto em dinheiro usa `contaDinheiro` (primeira conta manual corrente da Família; se não há, nasce "Dinheiro").

## As quatro propostas
| Proposta | Campos do Muse | Ao confirmar |
|---|---|---|
| **Km** | `apelido`, `km` | Grava leitura de km. **Ajuste:** o Muse não informa data; a leitura entra com o dia em que o pedido foi proposto. Regra do módulo (`conferirKm`): km só cresce comparando pela data; km igual vale. |
| **Abastecimento** | `apelido`, `data` (opc.), `quantidade` (litros, ou kWh no elétrico), `km`, `tanqueCheio`, `valor` (opc., R$) | Cria o abastecimento. Com `valor`, cria também o gasto manual em Carro e transporte, tipo Combustível, ligado ao abastecimento. Sem `valor`, fica em "Para completar". |
| **Serviço feito** | `apelido`, `data` (opc.), `km`, `itens` (1 a 12), `valor` (opc.) | Registra o serviço. Item com nome igual a um item do plano do veículo atualiza o status dele. **Ajuste:** só UM item fora da lista vira o "outro serviço" (2 a 60 letras), porque o serviço do app aceita um avulso só; dois ou mais fora da lista são recusados. Item repetido conta uma vez. Com `valor`, cria o gasto manual, tipo Manutenção. Km obrigatório. |
| **Vencimento pago** | `apelido`, `tipo` (ipva, licenciamento, seguro ou outro com `nome`), `novaData`, `valor` (opc.) | **Renova** o vencimento (nova data obrigatória, entre 1950 e 2100 e depois da atual; guarda a data antiga no histórico). Com `valor`, cria o gasto manual com o tipo do vencimento (IPVA, seguro etc.; "outro" vira "outros"). CNH é recusada. |

Regras específicas:
- **Vencimento com conta a pagar aberta ligada:** o pedido é recusado, com a orientação de pagar em Contas. Evita contar o mesmo pagamento duas vezes nos Custos. Vencimento que não existe no veículo também é recusado (cadastrar é no Levia).
- **Alerta "Parece já lançado"** (abastecimento, serviço e vencimento com valor): mesmo valor em centavos e até 3 dias de diferença contra gasto manual ou saída de extrato/cartão, lido com o cliente do **usuário** (RLS), como no gasto (`contarGastosParecidos` já existe). Falha de leitura = sem alerta. O botão Confirmar continua ativo. (PR 3, feita)
- Nada de compra do banco escolhida pelo Muse: se o gasto já está no extrato, o Célio recusa e marca a compra no Levia.
- Valor sem teto (até o limite do banco, 10 milhões), em destaque no card.
- Nota livre: fora desta etapa (sem texto livre do Muse além do item avulso e do nome do vencimento "outro").

## Rotas (PR 2, feitas e mescladas)
`POST` com `Authorization: Bearer <chave>`, molde `responderMuse`, escopo `agenda`:
- `/api/muse/agenda/pedidos-km` (`apelido`, `km`)
- `/api/muse/agenda/pedidos-abastecimento` (`apelido`, `data`?, `km`, `quantidade`, `tanqueCheio`, `valor`?)
- `/api/muse/agenda/pedidos-servico` (`apelido`, `data`?, `km`, `itens`, `valor`?)
- `/api/muse/agenda/pedidos-vencimento` (`apelido`, `tipo`, `nome`?, `novaData`, `valor`?)

Resposta: o pedido (lista branca `pedido`, estendida com `apelido, km, quantidade, tanqueCheio, itens, tipoVencimento`; `itens` sai como texto separado por "; "). OpenAPI, lista branca e testes que comparam os dois. Leitura continua em `/api/muse/veiculos` (o Muse usa o `apelido` de lá).

## Dados (migration aplicada em homologação em 13/12)
`muse_pedidos` (RLS ligado, sem política, só o servidor): colunas novas, todas opcionais: `veiculo_id` (cascata ao apagar o veículo), `km` (0 a 2.000.000), `quantidade` numeric(7,2) (>0 e ≤1000), `tanque_cheio`, `itens text[]` (1 a 12), `tipo_vencimento` (ipva/licenciamento/seguro/outro); índice `muse_pedidos_veiculo_idx`. `acao` aceita `km`, `abastecimento`, `servico` e `vencimento`. O check `muse_pedidos_campos_da_acao_check` foi refeito: cada ação antiga agora exige as colunas de veículo nulas (dentro do mesmo check, para uma migration futura que apague checks com "acao" não perder a regra). Reaproveitam: `dia` (data do registro ou NOVA data do vencimento), `valor` (opcional) e `titulo` (só o nome do vencimento "outro"). Advisors de segurança sem item novo. **A PR 3 não tem migration.**

## Código
- **PR 1 (mesclada, #306):** `lib/muse/veiculo-pedidos.ts` e `veiculo-pedidos.test.ts` (46 testes). Regras puras: `acharVeiculoPorApelido`; `validarFormaDoPedidoDeKm/Abastecimento/Servico/Vencimento`; `resolverItensDoServico`; `resolverVencimentoDoPedido`; `tipoDoGastoDoPedido`.
- **PR 2 (mesclada, #307):** migration; funções "guardado" (`pedidoDeKmGuardado` etc., recompõem e revalidam o pedido a partir das colunas); `services/muse-pedidos.ts` (`proporKm`, `proporAbastecimento`, `proporServico`, `proporVencimento`) e repos; quatro rotas; OpenAPI; lista branca; aviso no celular; cartões em `lib/muse/pedidos-dono.ts` e faixa da home (`lib/home/fontes.ts`).
- **PR 3 (mesclada, #308):**
  - `services/muse-decisoes.ts`: `prepararPedidoDeVeiculo` (confere tudo e devolve o que executar); `confirmarPedidoDoMuse` ganhou o último parâmetro `veiculos` (`VeiculosDoMuse`: repos de km, gastos, manutenção e vencimentos da Família); `DecisoesRepo.vencimentosDoVeiculo`; alerta "Parece já lançado" também nos pedidos de veículo com valor; `ERRO_DECISAO_VEICULO_EM_BREVE` saiu e entrou `ERRO_DECISAO_VEICULO_SUMIU`.
  - `services/muse-decisoes-repo.ts`: `vencimentosDoVeiculo` (chave de serviço, presa à casa do pedido).
  - `lib/muse/pedidos-dono.ts`: cartões de veículo com `podeConfirmar` (falso só se o veículo sumiu) e `alerta`.
  - `app/seguranca/muse/pedidos-acoes.ts`: monta os repos de veículo sempre no espaço "familia" e revalida `/veiculos`.
- LGPD (PR 4): `lgpd-inventario.md` (`muse_pedidos` com dados de veículo; a Meta como origem).

## PRs (Célio faz o merge na ordem)
1. **Mesclada (#306):** regras puras.
2. **Mesclada (#307), migration aplicada em homologação:** migration + rotas + OpenAPI + lista branca + aviso no celular.
3. **Mesclada (#308):** confirmação cria os registros + alerta "Parece já lançado".
4. **Esta PR:** documentação (LGPD, `modulos.md`, `arquitetura.md`, `passagem.md`, `passagem-muse.md`, esta passagem).
5. Teste real no Muse e no celular (do Célio).

## Para o Célio testar no Muse (depois do deploy da PR 3)
1. Reler o OpenAPI do Levia.
2. "O carro está com 48.200 km", "abasteci 38 litros, tanque cheio, 48.500 km, R$ 230", "troquei óleo e filtro aos 48.000 km por R$ 420", "paguei o IPVA do carro, vence de novo em 10/01/2028".
3. Conferir faixa na home, aviso no celular, alerta "Parece já lançado" e o registro depois de confirmar.
4. Conferir recusas: apelido que não casa, km menor, vencimento com conta aberta, data futura, dois itens fora da lista no serviço.

## Em aberto
- [ ] **Rodar `supabase/tests/rls_muse_pedidos_veiculos.sql` em homologação** (SQL Editor) e conferir tudo "ok"/"negado"/0.
- [ ] Teste real da leitura de veículos e saúde (`passagem-muse-saude-veiculos.md`) e da escrita (seção acima), no Muse e no celular.
- [ ] Texto da política de privacidade com a Meta como origem/destinatária (advogado). Ver `lgpd-inventario.md`, seção 3.5.
- [ ] Fora desta etapa: CNH e veículos do espaço Meu para o Muse (mudaria a regra "só Família").

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; "pode empurrar?" antes do push; commits com `Co-Authored-By`.
