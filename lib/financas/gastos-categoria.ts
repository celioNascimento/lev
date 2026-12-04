import { detectarParcela } from './cartao'
import { classificar, diaLocal } from './classificar'
import { mesDoCaixa, type ConfigFatura } from './fatura'
import { resumoDoMes } from './resumo-mes'
import type { RegraUsuario, TransacaoBruta } from './tipos'

// Os gastos de UMA categoria num mês, para a pessoa ver de onde veio o total de "Onde o dinheiro foi".
// Função pura. Usa exatamente o mesmo critério de `resumoDoMes` (mesmo mês pelo caixa, mesmas naturezas, mesmas regras),
// então a soma da lista sempre bate com o total que aparece no card.

const centavos = (n: number) => Math.round(n * 100) / 100

export type GastoDaCategoria = {
  id: string
  descricao: string
  nota: string | null
  sub: string | null
  // Positivo = gasto; negativo = estorno (abate da categoria).
  valor: number
  dia: string // AAAA-MM-DD, dia da compra
  origem: 'cartao' | 'conta'
  parcela: { atual: number; total: number } | null
  reservada?: boolean
  ocultaAte?: string | null
}

export type GastosDaCategoria = {
  mes: string
  grupo: string
  total: number
  quantidade: number
  // Quanto essa categoria pesa no que saiu no mês (0 a 100). Zero se não saiu nada.
  participacao: number
  // Do maior para o menor valor (estornos por último).
  gastos: GastoDaCategoria[]
  // O mesmo total dividido por subcategoria (maior primeiro); `sub` nulo = sem subcategoria.
  porSub: { sub: string | null; total: number; quantidade: number }[]
}

export function gastosDaCategoria(
  transacoes: TransacaoBruta[],
  mes: string,
  grupo: string,
  regras: RegraUsuario[] = [],
  // Como em `resumoDoMes`: a compra no cartão conta no mês da fatura.
  caixa?: ConfigFatura,
): GastosDaCategoria {
  const gastos: GastoDaCategoria[] = []
  let total = 0

  for (const t of transacoes) {
    const c = classificar(t, regras)
    const mesDaTransacao = caixa && t.contaTipo === 'CREDIT' ? mesDoCaixa(t.data, caixa, t.faturaMes) : c.mes
    if (mesDaTransacao !== mes) continue
    if (c.natureza !== 'gasto' && c.natureza !== 'estorno') continue
    if (c.grupo !== grupo) continue

    total -= c.fluxo
    gastos.push({
      id: t.id,
      descricao: t.descricao,
      nota: t.nota ?? null,
      sub: c.sub,
      valor: centavos(-c.fluxo),
      dia: diaLocal(t.data),
      origem: t.contaTipo === 'CREDIT' ? 'cartao' : 'conta',
      parcela: t.parcela ?? detectarParcela(t.descricao),
      reservada: Boolean(t.reservada),
      ocultaAte: t.ocultaAte ?? null,
    })
  }

  gastos.sort((a, b) => b.valor - a.valor || b.dia.localeCompare(a.dia) || a.descricao.localeCompare(b.descricao))
  const { gastou } = resumoDoMes(transacoes, mes, regras, caixa)
  return {
    mes,
    grupo,
    total: centavos(total),
    quantidade: gastos.length,
    participacao: gastou > 0 ? (centavos(total) / gastou) * 100 : 0,
    gastos,
    porSub: dividirPorSub(gastos),
  }
}

function dividirPorSub(gastos: GastoDaCategoria[]): GastosDaCategoria['porSub'] {
  const m = new Map<string | null, { total: number; quantidade: number }>()
  for (const g of gastos) {
    const a = m.get(g.sub) ?? { total: 0, quantidade: 0 }
    m.set(g.sub, { total: a.total + g.valor, quantidade: a.quantidade + 1 })
  }
  return [...m]
    .map(([sub, v]) => ({ sub, total: centavos(v.total), quantidade: v.quantidade }))
    .sort((a, b) => (a.sub === null ? 1 : 0) - (b.sub === null ? 1 : 0) || b.total - a.total)
}
