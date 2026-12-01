import { comFechamentos, configEfetiva, proximoVencimento, type ConfigFatura } from './fatura'
import { limiteFuturo } from './previsao'
import { mesValido } from './periodo'

// Datas e mês de um cartão, iguais para a tela do cartão e para a conferência com o app. Função pura.
export type PedidoContexto = {
  cartao: { id?: string; fechamento: string | null; vencimento: string | null }
  casa: ConfigFatura | null // configuração da casa
  porCartao: ConfigFatura | undefined // datas próprias deste cartão
  faturas: { mes: string; fechamento: string | null }[] // totais digitados do app, só deste cartão
  hojeDia: string // AAAA-MM-DD
  mesPedido: unknown // ?mes= da URL (qualquer coisa: é validado aqui)
  /** Conferência: não existe fatura futura, então o mês nunca passa da aberta. */
  ateAberta?: boolean
}

export function contextoDoCartao({ cartao, casa, porCartao, faturas, hojeDia, mesPedido, ateAberta = false }: PedidoContexto): { config: ConfigFatura; aberta: string; mes: string } {
  // Datas deste cartão; sem elas, as da casa. O que o Pluggy informar vale mais.
  const config = comFechamentos(configEfetiva(porCartao ?? casa, { fechamentoISO: cartao.fechamento, vencimentoISO: cartao.vencimento }), faturas)
  // A fatura aberta hoje (a que vence no próximo vencimento) é a que a tela abre; os meses são os do VENCIMENTO.
  const aberta = proximoVencimento(hojeDia, config).slice(0, 7)
  const teto = ateAberta ? aberta : limiteFuturo(hojeDia.slice(0, 7))
  const mes = mesValido(mesPedido) && mesPedido <= teto ? mesPedido : aberta
  return { config, aberta, mes }
}
