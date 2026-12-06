// "Como está o mês" no widget: os quatro números do caixa da aba Mês (entrou, saiu da conta, fatura e o que sobrou) num cartão.
// Só regras puras. O cálculo é o mesmo da tela (lib/financas/caixa.ts); aqui só se monta o cartão.

import type { ResumoCaixa } from '@/lib/financas/caixa'
import { formatarReais } from '@/lib/financas/formatar'
import { rotuloMes } from '@/lib/financas/periodo'
import type { CartaoDoWidget, LinhaDoWidget } from './cartoes'
import { textoSemValores } from './payload'

// Onde o toque leva: a aba Mês.
export const HREF_DO_MES = '/contas'

const MARCADOR = textoSemValores('R$ 0')

// Com os valores escondidos o número nem é escrito: só o marcador sai do servidor.
const dinheiro = (n: number, esconder: boolean): string => (esconder ? MARCADOR : formatarReais(n))

// Sem nada no mês (nenhuma entrada, saída nem fatura) e sem fatura aberta: nulo, e o cartão não aparece.
export function cartaoDoMes(caixa: ResumoCaixa | null, esconderValores: boolean): CartaoDoWidget | null {
  if (caixa === null) return null
  if (caixa.entrou === 0 && caixa.saiu === 0 && caixa.fatura === 0) return null
  const linha = (rotulo: string, valor: number, descricao: string | null = null): LinhaDoWidget => ({ rotulo, descricao, valor: dinheiro(valor, esconderValores), aviso: null, href: HREF_DO_MES })
  const faltou = caixa.sobrou < 0
  const situacaoDaFatura = caixa.fatura === 0 ? null : caixa.faturaAberta ? 'em aberto' : caixa.faturaPaga ? 'paga' : null
  return {
    id: 'como-esta-o-mes',
    titulo: `Como está o mês · ${rotuloMes(caixa.mes).split(' de ')[0].toLowerCase()}`,
    linhas: [
      linha('Entrou', caixa.entrou),
      linha('Saiu da conta', caixa.saiu),
      linha('Fatura', caixa.fatura, situacaoDaFatura),
      // Mês negativo: "Faltou", com o valor sem sinal (como na aba Mês).
      linha(faltou ? 'Faltou' : 'Sobrou', Math.abs(caixa.sobrou)),
    ],
  }
}
