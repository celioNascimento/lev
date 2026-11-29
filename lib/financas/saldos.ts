import { diaLocal, fluxoNormalizado } from './classificar'
import type { TransacaoBruta } from './tipos'

// Os saldos do topo da aba Mês: onde as contas começaram o mês, onde estão e para onde vão. Funções puras.

const centavos = (n: number) => Math.round(n * 100) / 100

export type SaldosDoMes = {
  inicial: number // saldo das contas no começo do mês
  atual: number // mês em andamento: o saldo de hoje; mês passado: o saldo no fim do mês
  previsto: number | null // só no mês em andamento: saldo de hoje menos a fatura que ainda falta pagar
  noFimDoMes: boolean // true quando `atual` é o saldo do último dia de um mês que já acabou
}

type Pedido = {
  transacoes: TransacaoBruta[] // só as das contas do banco entram na conta (cartão é ignorado)
  saldoAtual: number // soma dos saldos das contas de hoje
  mes: string // AAAA-MM
  mesAtual: string // mês de hoje, AAAA-MM
  faturaAPagar: number // fatura em aberto que ainda não foi paga (0 se não há)
}

// O saldo de um dia passado é o saldo de hoje menos o que se movimentou depois dele (mesmo critério do extrato).
// Não precisa de tabela nova nem de foto diária: sai das movimentações já lidas.
export function saldosDoMes({ transacoes, saldoAtual, mes, mesAtual, faturaAPagar }: Pedido): SaldosDoMes {
  const movimentos = transacoes.filter((t) => t.contaTipo === 'BANK').map((t) => ({ mes: diaLocal(t.data).slice(0, 7), fluxo: fluxoNormalizado(t) }))
  const soma = (f: (m: string) => boolean) => movimentos.filter((m) => f(m.mes)).reduce((s, m) => s + m.fluxo, 0)

  const inicial = centavos(saldoAtual - soma((m) => m >= mes))
  if (mes < mesAtual) return { inicial, atual: centavos(saldoAtual - soma((m) => m > mes)), previsto: null, noFimDoMes: true }
  return { inicial, atual: centavos(saldoAtual), previsto: centavos(saldoAtual - Math.max(0, faturaAPagar)), noFimDoMes: false }
}
