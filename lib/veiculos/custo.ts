// Quanto custa o veículo: gasto real (compras das Contas marcadas como do veículo), por mês, por ano e desde a compra. Funções puras.
// O valor de compra do veículo NÃO entra no gasto do mês: aparece à parte em "Desde a compra".
import { detectarParcela } from '@/lib/financas/cartao'
import { classificar } from '@/lib/financas/classificar'
import { mesDoCaixa, type ConfigFatura } from '@/lib/financas/fatura'
import type { RegraUsuario, TransacaoBruta } from '@/lib/financas/tipos'
import { ehTipoGasto, podeMarcarVeiculo, TIPOS_GASTO, type TipoGasto } from './gastos'

export type CompraDoVeiculo = {
  id: string
  descricao: string
  data: string
  // Mês do caixa (AAAA-MM): no cartão, o da fatura; no resto, o do calendário.
  mes: string
  // Em reais; estorno é negativo.
  valor: number
  tipo: TipoGasto
  foraDaMedia: boolean
  parcelada: boolean
  gastoId: string
}

export type GastosDoVeiculo = {
  total: number
  porMes: { mes: string; valor: number }[]
  // Da mais nova para a mais antiga.
  compras: CompraDoVeiculo[]
}

const centavos = (n: number) => Math.round(n * 100)
const reais = (c: number) => c / 100

function mesDaCompra(t: TransacaoBruta, mesCalendario: string, caixa?: ConfigFatura): string {
  return caixa && t.contaTipo === 'CREDIT' ? mesDoCaixa(t.data, caixa, t.faturaMes) : mesCalendario
}

export function gastosDoVeiculo(transacoes: readonly TransacaoBruta[], veiculoId: string, regras: RegraUsuario[] = [], caixa?: ConfigFatura): GastosDoVeiculo {
  const compras: CompraDoVeiculo[] = []
  for (const t of transacoes) {
    if (t.veiculo?.veiculoId !== veiculoId) continue
    const c = classificar(t, regras)
    if (!podeMarcarVeiculo(c.natureza)) continue
    compras.push({
      id: t.id,
      descricao: t.descricao,
      data: t.data,
      mes: mesDaCompra(t, c.mes, caixa),
      valor: reais(centavos(-c.fluxo)),
      tipo: ehTipoGasto(t.veiculo.tipo) ? t.veiculo.tipo : 'outros',
      foraDaMedia: t.veiculo.foraDaMedia,
      parcelada: Boolean(t.parcela ?? detectarParcela(t.descricao)),
      gastoId: t.veiculo.gastoId,
    })
  }
  compras.sort((a, b) => (a.data < b.data ? 1 : -1))
  let total = 0
  const porMes = new Map<string, number>()
  for (const c of compras) {
    total += centavos(c.valor)
    porMes.set(c.mes, (porMes.get(c.mes) ?? 0) + centavos(c.valor))
  }
  return { total: reais(total), porMes: [...porMes].sort(([a], [b]) => a.localeCompare(b)).map(([mes, v]) => ({ mes, valor: reais(v) })), compras }
}

const soma = (compras: readonly CompraDoVeiculo[]) => reais(compras.reduce((s, c) => s + centavos(c.valor), 0))

export const custoDoMes = (compras: readonly CompraDoVeiculo[], mes: string) => soma(compras.filter((c) => c.mes === mes))
export const custoDoAno = (compras: readonly CompraDoVeiculo[], ano: string) => soma(compras.filter((c) => c.mes.startsWith(`${ano}-`)))

// Quanto do ano foi para cada tipo de gasto (só os que têm valor), do maior para o menor.
export function custoPorTipoNoAno(compras: readonly CompraDoVeiculo[], ano: string): { tipo: TipoGasto; valor: number }[] {
  return TIPOS_GASTO.map((tipo) => ({ tipo, valor: soma(compras.filter((c) => c.tipo === tipo && c.mes.startsWith(`${ano}-`))) }))
    .filter((l) => l.valor !== 0)
    .sort((a, b) => b.valor - a.valor)
}

export type DesdeACompra = {
  // Só os gastos (compras marcadas) a partir da data de compra do veículo (todos, se não há data).
  gastos: number
  // O que se pagou pelo veículo, em linha separada. Null se não foi informado.
  valorCompra: number | null
  // Compra + gastos (só com valor de compra informado).
  total: number | null
}

export function desdeACompra(compras: readonly CompraDoVeiculo[], valorCompra: number | null, dataCompra: string | null): DesdeACompra {
  const gastos = soma(compras.filter((c) => !dataCompra || c.data.slice(0, 10) >= dataCompra))
  return { gastos, valorCompra, total: valorCompra === null ? null : reais(centavos(gastos) + centavos(valorCompra)) }
}

// Compras de combustível marcadas que ainda não têm litros e km (nenhum abastecimento ligado a elas): a lista "Para completar".
export function paraCompletar(compras: readonly CompraDoVeiculo[], gastoIdsLigados: ReadonlySet<string>): CompraDoVeiculo[] {
  return compras.filter((c) => c.tipo === 'combustivel' && c.valor > 0 && !gastoIdsLigados.has(c.gastoId))
}
