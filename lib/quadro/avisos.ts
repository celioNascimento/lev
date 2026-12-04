import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import type { Situacao } from './pedidos'

// Os textos dos avisos do Quadro no celular. Na tela bloqueada aparece pouco: nunca dinheiro, nunca o recado.
export const URL_PEDIDOS = '/quadro/pedidos'
const TITULO = 'Quadro da família'

export const avisoNovoPedido = (nomeDoFilho: string | null): Aviso => ({
  titulo: TITULO,
  corpo: `${nomeDoFilho?.trim() || 'Um dos filhos'} fez um pedido de permissão.`,
  url: URL_PEDIDOS,
  tag: 'quadro-pedidos',
})

// O filho só é avisado quando a resposta é liberada (os adultos viram e responderam).
export const avisoRespostaDoPedido = (situacao: Exclude<Situacao, 'aberto'>): Aviso => ({
  titulo: TITULO,
  corpo: situacao === 'aprovado' ? 'Seu pedido tem resposta: pode!' : situacao === 'negado' ? 'Seu pedido tem resposta.' : 'Seus pais vão conversar sobre o seu pedido.',
  url: URL_PEDIDOS,
  tag: 'quadro-pedidos',
})
