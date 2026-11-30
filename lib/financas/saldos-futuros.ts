import type { Previsao } from './previsao'

// Saldos do topo de um mês futuro. Função pura.
// O saldo previsto de cada mês é o do começo mais o que deve sobrar dele (renda − o que sai da conta − a fatura);
// o saldo inicial de um mês é o previsto do mês anterior. Sem a renda de algum mês do caminho, não dá para estimar: devolve null.

const centavos = (n: number) => Math.round(n * 100) / 100

export type SaldosFuturos = { inicial: number; previsto: number }

// Saldo de hoje descontando a fatura em aberto, mas só quando ela vence neste mês (é paga ainda neste mês).
// Se vence no mês seguinte, ela já entra na previsão desse mês e não pode ser descontada duas vezes.
export function saldoBaseDaPrevisao(saldoAtual: number, faturaAPagar: number, mesDaFaturaAberta: string, mesAtual: string): number {
  return centavos(mesDaFaturaAberta === mesAtual ? saldoAtual - Math.max(0, faturaAPagar) : saldoAtual)
}

// `previsoes`: uma por mês, do mês seguinte ao atual até o mês pedido (inclusive), em ordem.
export function saldosFuturos(saldoBase: number, previsoes: Previsao[]): SaldosFuturos | null {
  if (previsoes.length === 0) return null
  let saldo = saldoBase
  let inicial = saldoBase
  for (const p of previsoes) {
    if (p.sobraPrevista === null) return null
    inicial = saldo
    saldo = centavos(saldo + p.sobraPrevista)
  }
  return { inicial: centavos(inicial), previsto: saldo }
}
