// As fichas do resumo (saldo, fatura, falta pagar...) no formato do widget. Só regras puras.
// O widget recebe o texto pronto; com os valores escondidos, o número nem sai do servidor.

import { formatarReais } from '@/lib/financas/formatar'
import type { DadosDasFichas, FichaId } from '@/lib/home/fichas'

export type FichaDoWidget = {
  id: FichaId
  rotulo: string
  // "R$ 3.402,86" (ou "R$ ••••" com os valores escondidos).
  valor: string
  tom: 'ruim' | null
  // Caminho dentro do app (o widget abre este destino ao tocar).
  href: string
}

export const VALOR_ESCONDIDO = 'R$ ••••'

// Ficha sem dado (sem conta, sem cartão, sem projeto ativo) não aparece, como na tela inicial.
export function fichasDoWidget(ordem: readonly FichaId[], dados: DadosDasFichas, esconderValores: boolean): FichaDoWidget[] {
  const v = (n: number) => (esconderValores ? VALOR_ESCONDIDO : formatarReais(n))
  const temProjetos = dados.projetos !== null && dados.projetos.projetos.length > 0
  const contasAPagar = dados.contasAPagar ?? null
  const todas: Record<FichaId, FichaDoWidget | null> = {
    saldo: dados.saldoContas === null ? null : { id: 'saldo', rotulo: 'Contas', valor: v(dados.saldoContas), tom: dados.saldoContas < 0 ? 'ruim' : null, href: '/contas' },
    fatura: dados.fatura === null ? null : { id: 'fatura', rotulo: 'Fatura em aberto', valor: v(dados.fatura), tom: null, href: '/contas/cartao' },
    'falta-pagar':
      contasAPagar === null
        ? null
        : {
            id: 'falta-pagar',
            rotulo: contasAPagar.atrasadas > 0 ? `Falta pagar · ${contasAPagar.atrasadas} ${contasAPagar.atrasadas === 1 ? 'atrasada' : 'atrasadas'}` : 'Falta pagar',
            valor: v(contasAPagar.falta),
            tom: contasAPagar.atrasadas > 0 ? 'ruim' : null,
            href: '/contas/pagar',
          },
    investimentos: dados.investimentos === null ? null : { id: 'investimentos', rotulo: 'Investimentos', valor: v(dados.investimentos), tom: null, href: '/contas/investimentos' },
    'falta-projetos': temProjetos && dados.projetos ? { id: 'falta-projetos', rotulo: 'Falta nos projetos', valor: v(dados.projetos.faltaNoMes), tom: null, href: '/projetos' } : null,
  }
  return ordem.flatMap((id) => (todas[id] ? [todas[id]] : []))
}
