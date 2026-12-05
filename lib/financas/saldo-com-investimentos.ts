import { evolucaoInvestimentos } from './investimentos'
import { deslocarMes } from './periodo'
import type { SaldosDoMes } from './saldos'
import type { PontoSaldo, SerieSaldo } from './serie-saldo'

// O saldo das contas somado ao que está investido, para o gráfico e os números do topo da aba Mês. Funções puras.
// Os investimentos vêm da foto diária (`historico_investimentos`), que só existe desde que o Levia comecou a gravá-la.
// Sem foto até o comeco do mês, não há versão com investimentos: nada é estimado. Sem previsão de rendimento:
// o investido de hoje vale para o resto do mês.

const centavos = (n: number) => Math.round(n * 100) / 100
const dd = (n: number) => String(n).padStart(2, '0')

type Retrato = { dia: string; saldo: number; valorAplicado: number | null }
type SaldoDoDia = { dia: string; saldo: number }

// Quanto estava investido no fim de `dia` (AAAA-MM-DD): o último retrato até esse dia. Antes do primeiro retrato, null.
export function investidoEm(porDia: SaldoDoDia[], dia: string): number | null {
  let achado: number | null = null
  for (const p of porDia) {
    if (p.dia > dia) break
    achado = p.saldo
  }
  return achado
}

// O dia do primeiro retrato (AAAA-MM-DD), ou null se ainda não há nenhum.
export function historicoDesde(retratos: Retrato[]): string | null {
  return retratos.reduce<string | null>((menor, r) => (menor === null || r.dia < menor ? r.dia : menor), null)
}

// Primeiro mês (AAAA-MM) que pode ter a versão com investimentos: precisa de retrato até o último dia do mês anterior,
// então é sempre o mês seguinte ao do primeiro retrato. null se ainda não há retrato.
export function primeiroMesComInvestimentos(desde: string | null): string | null {
  return desde === null ? null : deslocarMes(desde.slice(0, 7), 1)
}

// O dia anterior ao dia 1 do mês: o saldo "do comeco do mês" é o do fim desse dia.
function ultimoDiaDoMesAnterior(mes: string): string {
  const d = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1, 0))
  return `${d.getUTCFullYear()}-${dd(d.getUTCMonth() + 1)}-${dd(d.getUTCDate())}`
}

type Pedido = {
  serie: SerieSaldo
  saldos: SaldosDoMes
  mes: string // AAAA-MM
  retratos: Retrato[]
}

// Devolve a série e os saldos do topo já com os investimentos, ou null quando não dá para montar (mês futuro ou sem histórico).
export function comInvestimentos({ serie, saldos, mes, retratos }: Pedido): { serie: SerieSaldo; saldos: SaldosDoMes } | null {
  if (serie.reais.length === 0) return null
  const porDia = evolucaoInvestimentos(retratos)
  const diaDoPonto = (p: PontoSaldo) => (p.dia === 0 ? ultimoDiaDoMesAnterior(mes) : `${mes}-${dd(p.dia)}`)

  const comeco = investidoEm(porDia, diaDoPonto(serie.reais[0]))
  if (comeco === null) return null // o histórico comecou depois do comeco do mês

  const reais = serie.reais.map((p) => ({ dia: p.dia, saldo: centavos(p.saldo + (investidoEm(porDia, diaDoPonto(p)) ?? comeco)) }))
  const agora = investidoEm(porDia, diaDoPonto(serie.reais[serie.reais.length - 1])) ?? comeco
  const previstos = serie.previstos.map((p) => ({ dia: p.dia, saldo: centavos(p.saldo + agora) }))

  return {
    serie: { diasNoMes: serie.diasNoMes, reais, previstos },
    saldos: {
      inicial: centavos(saldos.inicial + comeco),
      atual: centavos(saldos.atual + agora),
      previsto: saldos.previsto === null ? null : centavos(saldos.previsto + agora),
      noFimDoMes: saldos.noFimDoMes,
    },
  }
}
