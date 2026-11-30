import { diaLocal, fluxoNormalizado } from './classificar'
import { diasNoMesDe } from './fatura'
import type { SaldosFuturos } from './saldos-futuros'
import type { TransacaoBruta } from './tipos'

// A linha do saldo das contas, do começo ao fim do mês, para o gráfico do topo. Funções puras.
// Mesmo critério de `saldosDoMes` e do extrato: o saldo do fim de um dia é o saldo de hoje menos o que se movimentou depois dele.

const centavos = (n: number) => Math.round(n * 100) / 100

// dia 0 = o começo do mês (saldo inicial); 1 a N = o saldo no fim de cada dia.
export type PontoSaldo = { dia: number; saldo: number }

export type SerieSaldo = {
  diasNoMes: number
  reais: PontoSaldo[] // o que já aconteceu (linha cheia)
  previstos: PontoSaldo[] // do último ponto real (ou do começo) até o previsto do fim do mês (linha tracejada)
}

type Pedido = {
  transacoes: TransacaoBruta[] // só as das contas do banco entram (cartão é ignorado)
  saldoAtual: number
  mes: string // AAAA-MM
  mesAtual: string // AAAA-MM
  hoje: string // AAAA-MM-DD
  previsto: number | null // saldo previsto do fim do mês, só para o mês em andamento
}

const dd = (n: number) => String(n).padStart(2, '0')

// Mês passado ou em andamento. Mês futuro não tem movimentação: use `serieFutura`.
export function serieDoMes({ transacoes, saldoAtual, mes, mesAtual, hoje, previsto }: Pedido): SerieSaldo {
  const diasNoMes = diasNoMesDe(mes)
  const movimentos = transacoes.filter((t) => t.contaTipo === 'BANK').map((t) => ({ dia: diaLocal(t.data), fluxo: fluxoNormalizado(t) }))
  const saldoNoFimDe = (dia: string) => centavos(saldoAtual - movimentos.filter((m) => m.dia > dia).reduce((s, m) => s + m.fluxo, 0))

  // Num mês em andamento a linha cheia vai até hoje; num mês passado, até o último dia.
  const ultimoDia = mes < mesAtual ? diasNoMes : Math.min(diasNoMes, Number(hoje.slice(8, 10)))
  const reais: PontoSaldo[] = [{ dia: 0, saldo: centavos(saldoAtual - movimentos.filter((m) => m.dia >= `${mes}-01`).reduce((s, m) => s + m.fluxo, 0)) }]
  for (let d = 1; d <= ultimoDia; d++) reais.push({ dia: d, saldo: saldoNoFimDe(`${mes}-${dd(d)}`) })

  const emAndamento = mes === mesAtual && ultimoDia < diasNoMes && previsto !== null
  const previstos = emAndamento ? [reais[reais.length - 1], { dia: diasNoMes, saldo: centavos(previsto) }] : []
  return { diasNoMes, reais, previstos }
}

// Mês futuro: só há o começo e o fim estimados, ligados por uma linha tracejada.
export function serieFutura(mes: string, saldos: SaldosFuturos): SerieSaldo {
  const diasNoMes = diasNoMesDe(mes)
  return { diasNoMes, reais: [], previstos: [{ dia: 0, saldo: saldos.inicial }, { dia: diasNoMes, saldo: saldos.previsto }] }
}
