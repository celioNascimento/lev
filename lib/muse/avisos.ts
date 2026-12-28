import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import { formatarReais } from '@/lib/financas/formatar'
import { diaCurto } from '@/lib/quadro/avisos'
import { horaCurta } from '@/lib/quadro/avisos-compromissos'
import { ROTA_PEDIDOS_DO_MUSE } from './rotas'
import type { PedidoDeAgenda } from './respostas'

// O aviso "o Muse propôs algo e espera a sua confirmação" (docs/passagem-avisos-muse.md). Só título, dia e hora; nunca local.
// O valor de uma conta proposta só entra quando a pessoa mantém "Mostrar valores" ligado (quem chama decide).

export const URL_PEDIDOS_DO_MUSE = ROTA_PEDIDOS_DO_MUSE
export const URL_DAS_ANALISES = '/analises'

// "O Muse enviou uma análise": só a contagem. Nunca título, causa, categoria nem valor (o aviso passa pelo FCM, fora do Brasil).
// A tag é fixa: uma leitura nova substitui o aviso anterior.
export function avisoDaLeituraDoMuse(achados: number): Aviso {
  return { titulo: 'Análise do Muse', corpo: `O Muse enviou uma análise: ${achados} ${achados === 1 ? 'ponto' : 'pontos'}`, url: URL_DAS_ANALISES, tag: 'muse-leitura' }
}
const TITULO = 'Pedido do Muse'

// O pedido precisa dos campos do tipo dele; sem eles não há o que dizer e o aviso não sai.
export function avisoDoPedidoDoMuse(p: PedidoDeAgenda, comValor: boolean): Aviso | null {
  const tag = `muse-pedido:${p.id}`
  if (p.acao === 'excluir') {
    const titulo = p.titulo?.trim()
    return { titulo: TITULO, corpo: titulo ? `Muse propõe excluir: ${titulo}` : 'Muse propõe excluir um compromisso', url: URL_PEDIDOS_DO_MUSE, tag }
  }
  // Pedidos de veículo (docs/passagem-muse-veiculos-escrita.md): só o apelido e o dia; nunca km, itens nem o valor sem "Mostrar valores".
  if (p.acao === 'km' || p.acao === 'abastecimento' || p.acao === 'servico' || p.acao === 'vencimento') {
    const apelido = p.apelido?.trim()
    if (!apelido || !p.dia) return null
    const valor = comValor && p.valor !== null && p.valor !== undefined ? ` · ${formatarReais(p.valor)}` : ''
    const texto = {
      km: `Muse propõe registrar o km: ${apelido}, ${diaCurto(p.dia)}`,
      abastecimento: `Muse propõe abastecimento: ${apelido}, ${diaCurto(p.dia)}${valor}`,
      servico: `Muse propõe serviço feito: ${apelido}, ${diaCurto(p.dia)}${valor}`,
      vencimento: `Muse propõe renovar vencimento: ${apelido}, ${diaCurto(p.dia)}${valor}`,
    }[p.acao]
    return { titulo: TITULO, corpo: texto, url: URL_PEDIDOS_DO_MUSE, tag }
  }
  // Novo valor de conta: só o Claude propõe, e o pedido do Claude não avisa no celular (docs/passagem-mcp.md, "Ficou de fora").
  if (p.acao === 'valor_conta') return null
  if (!p.titulo || !p.dia) return null
  if (p.acao === 'gasto') {
    const valor = comValor && p.valor !== null ? ` · ${formatarReais(p.valor)}` : ''
    return { titulo: TITULO, corpo: `Muse propõe gasto: ${p.titulo}, ${diaCurto(p.dia)}${valor}`, url: URL_PEDIDOS_DO_MUSE, tag }
  }
  if (p.acao === 'conta') {
    const valor = comValor && p.valor !== null ? ` · ${formatarReais(p.valor)}` : ''
    return { titulo: TITULO, corpo: `Muse propõe conta: ${p.titulo}, vence ${diaCurto(p.dia)}${valor}`, url: URL_PEDIDOS_DO_MUSE, tag }
  }
  if (p.acao === 'plano') {
    const valor = comValor && p.valor !== null ? ` · ${formatarReais(p.valor)}` : ''
    return { titulo: TITULO, corpo: `Muse propõe plano: ${p.titulo}, ${diaCurto(p.dia)}${valor}`, url: URL_PEDIDOS_DO_MUSE, tag }
  }
  const quando = `${diaCurto(p.dia)}${p.horaInicio ? ` ${horaCurta(p.horaInicio)}` : ''}`
  return { titulo: TITULO, corpo: `Muse propõe: ${p.titulo}, ${quando}`, url: URL_PEDIDOS_DO_MUSE, tag }
}
