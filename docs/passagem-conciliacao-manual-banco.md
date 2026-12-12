# Levia – passagem: lançamento manual × lançamento do banco (Pluggy) (12/12/2026)

Complementa `modulos.md` ("Lançamento à mão × lançamento do banco"), `passagem-contas-a-pagar.md` (duplicidade de Contas a pagar) e `passagem-mes-do-gasto.md`. **Status: implementado nas PRs #249 a #253 (empilhadas, aguardando merge do Célio) e esta de docs.** A migration já está aplicada em homologação (único ambiente).

## O problema
O Célio lança um gasto à mão e, depois, o banco (Pluggy) traz o mesmo gasto. Nada ligava os dois, então o gasto contava em dobro (sobra menor, categoria e orçamento inflados, saldo errado).

## Decisões do Célio (12/12)
- **Quando procurar:** quando o do banco chega (cálculo na leitura), na hora de lançar à mão e numa lista de pares suspeitos (Conferência).
- **Critério:** mesmo valor, **até 5 dias**, conta **não** exigida (a mesma conta tem prioridade), conta corrente e cartão.
- **Ao confirmar:** fica o do banco e herda o do manual; o manual é apagado. **Nunca junta sozinho.**
- **Início:** só em "Próximos dias", só adultos, fora da faixa de urgência e do widget.
- **Ao lançar à mão:** o aviso aparece ao tocar em Lançar; "É esse: não lançar" só não cria (não aplica categoria nem observação no do banco).
- Conflito (minha suposição, não contestada): categoria e observação escolhidas no manual vencem.

## O que foi feito
| PR | O quê |
|---|---|
| #249 (mesclada) | `lib/financas/pares-manual-banco.ts` + 33 testes |
| #250 | Migration (tabelas `lancamentos_consolidados` e `pares_recusados`; função `consolidar_lancamento_manual`), serviço, repositório, mensagens, teste de RLS |
| #251 | Cartão "Parece duplicado" na Conferência, com prévia antes de juntar |
| #252 | Item "N lançamentos parecem repetidos" no Início (`semDia`) |
| #253 | Aviso ao lançar à mão |
| docs | `modulos.md`, `arquitetura.md`, `passagem.md`, `lgpd-inventario.md` |

## Mapa de tudo que aponta para um lançamento (consolidação)
`regras_categoria`, `notas_transacao`, `ajustes_caixa`, `compras_fatura`, `tag_transacao`, `projeto_gastos`, `veiculo_gastos` (o abastecimento acompanha) passam para o do banco. **Bloqueiam** (sem gravar): `divisoes_transacao`, `transferencias_internas`, `transacoes_bancarias.oculta_id`, `pagamentos_conta.transacao_id` e `contas_a_pagar.transacao_origem_id` (a duplicidade de Contas a pagar já cuida), `lancamentos_consolidados` (o banco já absorveu outro manual). `sugestoes_recusadas.transacao_id` não tem FK e não é tocada.

## Limites conhecidos (em aberto)
- [ ] **Caso de 14 dias** (Pix lançado em 22/11, trazido em 06/12) não entra na janela de 5 dias. Ideia: lista à parte de pares de mesmo valor com datas distantes, sempre com confirmação.
- [ ] Espaços diferentes (Meu × Família): a lista pode mostrar o par, mas a função recusa com mensagem clara (`conflito:espacos_diferentes`). Filtrar por espaço na lista exigiria a casa em `TransacaoBruta`.
- [ ] "Esse gasto é de outro mês" (`passagem-mes-do-gasto.md`) ainda não foi empurrada/aplicada: se o mês mudar ao juntar, vale o mês do banco.
- [ ] O item do Início e a Conferência leem os últimos 3 meses a cada abertura; se pesar, guardar a contagem em cache curto.
- Compra parcelada no cartão fica de fora; a troca de id de compra pendente do cartão pelo Pluggy é outro problema.

## Regras (iguais)
Só homologação antes de produção; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; commits com `Co-Authored-By`.
