import { mesLocal } from './classificar'
import { deslocarMes } from './periodo'
import type { Classificada, TransacaoBruta } from './tipos'

// "Esse gasto é de outro mês": a pessoa diz a que mês pertence uma saída da conta corrente (ex.: viagem de novembro paga em dezembro).
// O mês escolhido vale para gráficos, categorias, orçamentos e previsão; saldo, extrato e Caixa seguem a data real. Funções puras.

const MESES_ANTES = 6
const MESES_DEPOIS = 2
const MES = /^\d{4}-(0[1-9]|1[0-2])$/

// Só saída (gasto) de conta corrente que veio do banco. Não vale para cartão (já tem o mês da fatura), entrada, pagamento de fatura,
// dinheiro entre contas suas, lançamento manual, escondido (reservado ou oculto) nem dividido em categorias.
// "Já ligada a uma conta a pagar" só o servidor sabe; ele recusa também.
export function podeMoverMes(t: TransacaoBruta, c: Classificada): boolean {
  return (
    t.contaTipo === 'BANK' &&
    !t.manual &&
    !t.reservada &&
    !t.ocultaAte &&
    !t.interna &&
    !(t.divisao && t.divisao.length > 1) &&
    !t.parte &&
    !t.estimativa &&
    c.natureza === 'gasto' &&
    c.fluxo < 0
  )
}

// Meses que a pessoa pode escolher para um gasto de `dataISO`: do mais antigo ao mais novo, sem o mês real.
export function opcoesDeMesDoGasto(mesReal: string): string[] {
  const lista: string[] = []
  for (let k = -MESES_ANTES; k <= MESES_DEPOIS; k++) if (k !== 0) lista.push(deslocarMes(mesReal, k))
  return lista
}

export function mesDoGastoValido(dataISO: string, mes: unknown): mes is string {
  return typeof mes === 'string' && MES.test(mes) && opcoesDeMesDoGasto(mesLocal(dataISO)).includes(mes)
}
