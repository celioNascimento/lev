import { resumoDoMes } from './resumo-mes'
import { deslocarMes } from './periodo'
import { diaLocal } from './classificar'
import type { RegraUsuario, TransacaoBruta } from './tipos'

export type Situacao = 'tranquilo' | 'atencao' | 'estourado'

export type EstadoOrcamento = 'ok' | 'perto' | 'estourou'
export type LinhaOrcamento = { grupo: string; teto: number; gasto: number; pct: number; estado: EstadoOrcamento }

export type Saude = {
  semRenda: boolean
  gastoDaRenda: { gasto: number; renda: number; pct: number; restante: number; projecao: number; projecaoPct: number; situacao: Situacao } | null
  reserva: { meses: number; mediaMensal: number; mesesUsados: number; situacao: 'baixa' | 'boa' | 'forte' } | null
  cartao: { fatura: number; pctRenda: number; parcelasFuturas: number } | null
  orcamentos: LinhaOrcamento[]
}

type Entrada = {
  renda: number | null // renda mensal da casa
  gastoDoMes: number
  gastosPorGrupo: { grupo: string; total: number }[]
  diaDoMes: number
  diasNoMes: number
  orcamentos: Record<string, number> // grupo -> teto
  investido: number
  mediaMensal: { media: number; mesesUsados: number } | null
  fatura: number | null
  parcelasFuturas: number
}

const r2 = (n: number) => Math.round(n * 100) / 100

export function diasNoMes(mes: string): number {
  const [a, m] = mes.split('-').map(Number)
  return new Date(Date.UTC(a, m, 0)).getUTCDate()
}

// Gasto médio dos últimos meses completos. Ignora meses sem gasto e o primeiro mês dos dados se
// a leitura começou no meio dele (o que daria uma média artificialmente baixa).
export function mediaGastoMensal(
  transacoes: TransacaoBruta[],
  mesAtual: string,
  regras: RegraUsuario[] = [],
  quantos = 3,
): { media: number; mesesUsados: number } | null {
  if (transacoes.length === 0) return null
  const primeira = transacoes.reduce((m, t) => (t.data < m ? t.data : m), transacoes[0].data)
  const diaPrimeira = diaLocal(primeira)
  const mesPrimeira = diaPrimeira.slice(0, 7)
  const comecouNoMeio = Number(diaPrimeira.slice(8, 10)) > 3

  const valores: number[] = []
  for (let i = 1; i <= quantos; i++) {
    const mes = deslocarMes(mesAtual, -i)
    if (mes < mesPrimeira || (comecouNoMeio && mes === mesPrimeira)) continue
    const g = resumoDoMes(transacoes, mes, regras).gastou
    if (g > 0) valores.push(g)
  }
  if (valores.length === 0) return null
  return { media: r2(valores.reduce((s, v) => s + v, 0) / valores.length), mesesUsados: valores.length }
}

const estadoOrcamento = (pct: number): EstadoOrcamento => (pct >= 100 ? 'estourou' : pct >= 80 ? 'perto' : 'ok')

export function avaliarSaude(e: Entrada): Saude {
  const temRenda = e.renda !== null && e.renda > 0
  const renda = e.renda ?? 0

  let gastoDaRenda: Saude['gastoDaRenda'] = null
  if (temRenda) {
    const projecao = e.diaDoMes > 0 ? (e.gastoDoMes / e.diaDoMes) * e.diasNoMes : e.gastoDoMes
    const projecaoPct = (projecao / renda) * 100
    gastoDaRenda = {
      gasto: r2(e.gastoDoMes),
      renda: r2(renda),
      pct: r2((e.gastoDoMes / renda) * 100),
      restante: r2(renda - e.gastoDoMes),
      projecao: r2(projecao),
      projecaoPct: r2(projecaoPct),
      situacao: projecaoPct >= 100 ? 'estourado' : projecaoPct >= 85 ? 'atencao' : 'tranquilo',
    }
  }

  let reserva: Saude['reserva'] = null
  if (e.mediaMensal && e.mediaMensal.media > 0) {
    const meses = r2(e.investido / e.mediaMensal.media)
    reserva = {
      meses,
      mediaMensal: e.mediaMensal.media,
      mesesUsados: e.mediaMensal.mesesUsados,
      situacao: meses >= 6 ? 'forte' : meses >= 3 ? 'boa' : 'baixa',
    }
  }

  const cartao: Saude['cartao'] =
    temRenda && e.fatura !== null
      ? { fatura: r2(e.fatura), pctRenda: r2((e.fatura / renda) * 100), parcelasFuturas: r2(e.parcelasFuturas) }
      : null

  const gastoPorGrupo = new Map(e.gastosPorGrupo.map((g) => [g.grupo, g.total]))
  const orcamentos = Object.entries(e.orcamentos)
    .filter(([, teto]) => teto > 0)
    .map(([grupo, teto]) => {
      const gasto = gastoPorGrupo.get(grupo) ?? 0
      const pct = r2((gasto / teto) * 100)
      return { grupo, teto: r2(teto), gasto: r2(gasto), pct, estado: estadoOrcamento(pct) }
    })
    .sort((a, b) => b.pct - a.pct)

  return { semRenda: !temRenda, gastoDaRenda, reserva, cartao, orcamentos }
}
