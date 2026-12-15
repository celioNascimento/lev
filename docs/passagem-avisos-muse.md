# Levia – passagem: aviso de pedido do Muse no celular (13/12/2026)

**Estado (13/12):** PR única implementada e empurrada (`feat/avisos-muse`), **sem migration**. PR de CNH e manutenção já mesclada; teste real no celular dos quatro grupos anteriores (Casa e família, Cartão e orçamento, Vencimentos, CNH e manutenção) segue pendente. Este é o **último grupo** de avisos.

Continua `passagem-avisos-cnh-manutencao.md` e `passagem-muse-agenda.md`. Aqui: avisar no celular quando o Muse **propõe** algo e espera a confirmação no Levia.

## Decisões do Célio (13/12)
- **O que avisar:** só o **pedido do Muse esperando** (criar compromisso, excluir compromisso, propor conta a pagar). Ficam de fora, por ora: pedido perto de expirar, chave do Muse perto de vencer e banco para reconectar.
- **Valor:** a conta proposta segue "Mostrar valores" (ligado por padrão).
- **Chave de liga/desliga:** reaproveita uma existente (sem migration). Escolha do Claude, para objetar: **"Contas a pagar" (`contas`)**, do grupo "Contas e agenda".

## Decisões do Claude, para objetar
- **Quem recebe:** só o dono da chave do Muse, e só se for adulto. A outra pessoa da casa, filhos e tablet nunca.
- **Quando:** na hora em que o pedido **nasce**. O pedido igual que ainda está pendente devolve o existente e **não avisa de novo**. Os limites do Muse (5 pendentes, 10 por hora) seguram uma enxurrada.
- **Texto** (título "Pedido do Muse"): "Muse propõe: Jantar, 24/12 19h30"; "Muse propõe excluir: Jantar"; "Muse propõe conta: Luz, vence 20/12 · R$ 180,00" (valor só com "Mostrar valores"). **Nunca o local.** O toque abre a tela **Pedidos do Muse** (`/pedidos-do-muse`, desde 15/12; antes abria Configurações > Muse), onde se confirma ou recusa.
- **Sem registro de "já avisei":** o pedido tem id único e o aviso sai uma vez, quando ele é criado. Por isso não há chave nova em `avisos_compromissos_enviados`.
- **Preferências ilegíveis:** o aviso sai **sem valor** (avisar vale mais do que ficar calado; dinheiro nunca às cegas).

## Como funciona
- **Texto** em `lib/muse/avisos.ts` (`avisoDoPedidoDoMuse`, puro).
- **Regra** em `services/avisos-muse.ts` (`avisarPedidoDoMuse`): papel adulto, chave `contas`, valor por `valores`. Falha nunca estoura.
- **Ligação ao servidor** em `services/avisos-muse-agora.ts` (`avisarPedidoDoMuseAgora`): cliente de serviço, `criarAvisadorBasicoDoServidor`.
- **Gancho:** `services/muse-pedidos.ts` ganhou o parâmetro opcional `aoCriar`, chamado só quando nasce um pedido novo. As três rotas (`pedidos`, `pedidos-conta`, `pedidos-exclusao`) passam `after(() => avisarPedidoDoMuseAgora(...))`, então o Muse não espera o envio.
- **Excluir:** `compromissoDaCasa` passou a devolver também o `titulo`; ele vai só para o aviso, o pedido gravado continua sem título.
- **Tela de Avisos:** a descrição da chave "Contas a pagar" cita o pedido do Muse.
- **LGPD:** `docs/lgpd-inventario.md` atualizado (linha do FCM: o aviso leva título e dia/hora, ou nome e vencimento da conta, e o valor só com "Mostrar valores").

## Pontos para o Célio objetar
- **Chave única:** desligar "Contas a pagar" também desliga o aviso do Muse. Se preferir um liga/desliga próprio, é uma coluna nova (migration só com "pode aplicar").
- **Pedido não confirmado:** o aviso sai uma vez. Se o aviso se perder, o pedido continua na faixa da home e em Configurações > Muse até expirar (24 h).
- **Título livre:** o título do compromisso proposto é texto do Muse e passa pelo FCM (mesma observação do inventário de LGPD).
- **Política de privacidade:** ainda não foi atualizada; vale revisar com o advogado.

## Falta
- [x] Implementação e testes (4.085 testes; eslint limpo; `tsc` só com o erro antigo de `LayoutProps`).
- [ ] Merge do Célio.
- [ ] Teste real no celular (os cinco grupos de avisos e o teste do Muse, PR 6 de `passagem-muse-orcamento.md`).
- [ ] Texto da política de privacidade.

## Regras (iguais)
Só homologação; migration e dados reais só com "pode aplicar"; sem segredos no chat nem no código; Célio faz o merge; commits com `Co-Authored-By`.
