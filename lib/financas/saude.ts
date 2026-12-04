import { resumoDoMes } from './resumo-mes'
import { deslocarMes } from './periodo'
import { classificar, diaLocal } from './classificar'
import { ehEmProcessamento } from './categorias'
import type { RegraUsuario, TransacaoBruta } from './tipos'

export type Situacao = 'tranquilo' | 'atencao' | 'estourado'

export type EstadoOrcamento = 'ok' | 'perto' | 'estourou'
// `sub` só existe nas linhas de teto de subcategoria (ex.: grupo "Casa e contas", sub "Condomínio").
export type LinhaOrcamento = { grupo: string; sub?: string; teto: number; gasto: number; pct: number; estado: EstadoOrcamento }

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
  orcamentosSub?: Record<string, Record<string, number>> // grupo -> sub -> teto
  gastosPorSub?: GastoDaSub[]
  investido: number
  mediaMensal: { media: number; mesesUsados: number } | null
  fatura: number | null
  parcelasFuturas: number
}

const r2 = (n: number) => Math.round(n * 100) / 100

export type GastoDaSub = { grupo: string; sub: string; total: number }

export function diasNoMes(mes: string): number {
  const [a, m] = mes.split('-').map(Number)
  return new Date(Date.UTC(a, m, 0)).getUTCDate()
}

// Os meses completos anteriores ao atual (até `quantos`) que servem para tirar médias. Ignora meses antes dos dados e o
// primeiro mês, se a leitura começou no meio dele (o que daria uma média artificialmente baixa).
function mesesCompletos(transacoes: TransacaoBruta[], mesAtual: string, quantos: number): string[] {
  if (transacoes.length === 0) return []
  const primeira = transacoes.reduce((m, t) => (t.data < m ? t.data : m), transacoes[0].data)
  const diaPrimeira = diaLocal(primeira)
  const mesPrimeira = diaPrimeira.slice(0, 7)
  const comecouNoMeio = Number(diaPrimeira.slice(8, 10)) > 3
  const meses: string[] = []
  for (let i = 1; i <= quantos; i++) {
    const mes = deslocarMes(mesAtual, -i)
    if (mes < mesPrimeira || (comecouNoMeio && mes === mesPrimeira)) continue
    meses.push(mes)
  }
  return meses
}

// Gasto médio dos últimos meses completos. Ignora meses sem gasto.
export function mediaGastoMensal(
  transacoes: TransacaoBruta[],
  mesAtual: string,
  regras: RegraUsuario[] = [],
  quantos = 3,
): { media: number; mesesUsados: number } | null {
  // Compras de tags "fora da média" (viagem, festa) ficam de fora; os meses completos são os dos dados todos.
  const base = transacoes.filter((t) => !t.foraDaMedia)
  const valores = mesesCompletos(transacoes, mesAtual, quantos)
    .map((mes) => resumoDoMes(base, mes, regras).gastou)
    .filter((g) => g > 0)
  if (valores.length === 0) return null
  return { media: r2(valores.reduce((s, v) => s + v, 0) / valores.length), mesesUsados: valores.length }
}

export type MediaDoGrupo = { media: number; mesesUsados: number }

// Média mensal de cada categoria nos últimos meses completos, para sugerir tetos. Compras de tags "fora da média" não entram. Divide pelos meses completos que
// tiveram algum gasto, então uma categoria que não aparece em todos os meses fica com média menor, como na vida real.
export function mediaPorGrupo(transacoes: TransacaoBruta[], mesAtual: string, regras: RegraUsuario[] = [], quantos = 3): Record<string, MediaDoGrupo> {
  const base = transacoes.filter((t) => !t.foraDaMedia)
  const resumos = mesesCompletos(transacoes, mesAtual, quantos)
    .map((mes) => resumoDoMes(base, mes, regras))
    .filter((r) => r.gastou > 0)
  if (resumos.length === 0) return {}
  const soma = new Map<string, number>()
  for (const r of resumos) for (const g of r.porGrupo) soma.set(g.grupo, (soma.get(g.grupo) ?? 0) + g.total)
  const medias: Record<string, MediaDoGrupo> = {}
  // "Em processamento" não é categoria: não tem média nem teto (o lançamento volta à categoria dele quando for mostrado).
  for (const [grupo, total] of soma) if (total > 0 && !ehEmProcessamento(grupo)) medias[grupo] = { media: r2(total / resumos.length), mesesUsados: resumos.length }
  return medias
}

// Teto sugerido: a média arredondada para cima, de 10 em 10 reais.
export const sugerirTeto = (media: number) => Math.ceil(media / 10) * 10

export type MediasPorSub = Record<string, Record<string, MediaDoGrupo>> // grupo -> subcategoria -> média

// Quanto saiu em cada subcategoria no mês (só as compras que têm subcategoria; estorno abate). Mesmo critério de mês de `resumoDoMes`.
export function gastosPorSub(transacoes: TransacaoBruta[], mes: string, regras: RegraUsuario[] = []): GastoDaSub[] {
  const soma = new Map<string, GastoDaSub>()
  for (const t of transacoes) {
    const c = classificar(t, regras)
    if (c.mes !== mes || !c.sub || (c.natureza !== 'gasto' && c.natureza !== 'estorno')) continue
    const chave = `${c.grupo}\u0000${c.sub}`
    const atual = soma.get(chave) ?? { grupo: c.grupo, sub: c.sub, total: 0 }
    atual.total -= c.fluxo
    soma.set(chave, atual)
  }
  return [...soma.values()].map((g) => ({ ...g, total: r2(g.total) }))
}

// Média mensal de cada subcategoria nos últimos meses completos, no mesmo critério de `mediaPorGrupo` (sem "fora da média",
// dividindo pelos meses completos que tiveram gasto). Só entram subcategorias com média maior que zero.
export function mediaPorSub(transacoes: TransacaoBruta[], mesAtual: string, regras: RegraUsuario[] = [], quantos = 3): MediasPorSub {
  const base = transacoes.filter((t) => !t.foraDaMedia)
  const meses = mesesCompletos(transacoes, mesAtual, quantos)
    .map((mes) => ({ gastou: resumoDoMes(base, mes, regras).gastou, subs: gastosPorSub(base, mes, regras) }))
    .filter((m) => m.gastou > 0)
  if (meses.length === 0) return {}
  const soma = new Map<string, GastoDaSub>()
  for (const m of meses) {
    for (const s of m.subs) {
      const chave = `${s.grupo}\u0000${s.sub}`
      const atual = soma.get(chave) ?? { grupo: s.grupo, sub: s.sub, total: 0 }
      atual.total += s.total
      soma.set(chave, atual)
    }
  }
  const medias: MediasPorSub = {}
  for (const s of soma.values()) {
    if (s.total > 0) (medias[s.grupo] ??= {})[s.sub] = { media: r2(s.total / meses.length), mesesUsados: meses.length }
  }
  return medias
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
  const linha = (grupo: string, teto: number, gasto: number, sub?: string): LinhaOrcamento => {
    const pct = r2((gasto / teto) * 100)
    return { grupo, ...(sub ? { sub } : {}), teto: r2(teto), gasto: r2(gasto), pct, estado: estadoOrcamento(pct) }
  }
  const doGrupo = Object.entries(e.orcamentos)
    .filter(([, teto]) => teto > 0)
    .map(([grupo, teto]) => linha(grupo, teto, gastoPorGrupo.get(grupo) ?? 0))
  // Teto de subcategoria só aparece onde existe (a tela não mostra subcategoria sem teto).
  const gastoPorSub = new Map((e.gastosPorSub ?? []).map((g) => [`${g.grupo}\u0000${g.sub}`, g.total]))
  const dasSubs = Object.entries(e.orcamentosSub ?? {}).flatMap(([grupo, subs]) =>
    Object.entries(subs)
      .filter(([, teto]) => teto > 0)
      .map(([sub, teto]) => linha(grupo, teto, gastoPorSub.get(`${grupo}\u0000${sub}`) ?? 0, sub)),
  )
  const orcamentos = [...doGrupo, ...dasSubs].sort((a, b) => b.pct - a.pct)

  return { semRenda: !temRenda, gastoDaRenda, reserva, cartao, orcamentos }
}
