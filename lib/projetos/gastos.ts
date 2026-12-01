import { normalizarTexto, classificar } from '@/lib/financas/classificar'
import { detectarParcela } from '@/lib/financas/cartao'
import { mesDoCaixa, type ConfigFatura } from '@/lib/financas/fatura'
import { semSufixoParcela } from '@/lib/financas/previsao'
import type { Natureza, RegraUsuario, TransacaoBruta } from '@/lib/financas/tipos'
import type { Orcamento } from './orcamento'

// Gastos reais de um projeto: compras do banco ou do cartão que a pessoa marcou como "do projeto". Funções puras.
// A compra continua sendo uma compra normal (categoria, mês, totais); a marca só diz a que projeto (e item) ela pertence.

// A que projeto (e, opcionalmente, a que item do orçamento) uma compra pertence.
export type MarcaProjeto = { projetoId: string; itemId: string | null }

// Só compra de verdade (gasto ou estorno) pode ser marcada: pagamento de fatura, transferência entre contas suas e investimento ficam de fora.
export const podeMarcarProjeto = (natureza: Natureza) => natureza === 'gasto' || natureza === 'estorno'

const MAX_BASE = 120

// Identifica uma compra parcelada: a descrição sem o "n/m" (normalizada) + o total de parcelas + a conta. O valor da parcela fica de
// fora (pode variar em centavos). Compra sem parcela, ou sem conta conhecida, devolve null e é marcada só pela própria movimentação.
export function chaveParcela(t: { descricao: string; parcela?: { atual: number; total: number } | null; contaId?: string }): string | null {
  const p = t.parcela ?? detectarParcela(t.descricao)
  if (!p || !t.contaId) return null
  const base = normalizarTexto(semSufixoParcela(t.descricao)).replace(/\s+/g, ' ').trim().slice(0, MAX_BASE)
  if (base.length < 2) return null
  return `${base}|${p.total}|${t.contaId}`
}

export type CompraDoProjeto = { id: string; descricao: string; data: string; mes: string; valor: number; itemId: string | null; grupo: string; parcelada: boolean }

export type GastosDoProjeto = {
  total: number
  // Gasto de cada item (id do item); o que não tem item fica em `semItem`.
  porItem: Record<string, number>
  semItem: number
  porMes: { mes: string; valor: number }[]
  compras: CompraDoProjeto[]
}

const centavos = (n: number) => Math.round(n * 100)
const reais = (c: number) => c / 100

// O mês pesa como nas Contas: no cartão, o da fatura (com a configuração); no resto, o do calendário.
function mesDaCompra(t: TransacaoBruta, mesCalendario: string, caixa?: ConfigFatura): string {
  return caixa && t.contaTipo === 'CREDIT' ? mesDoCaixa(t.data, caixa, t.faturaMes) : mesCalendario
}

export function gastosDoProjeto(transacoes: readonly TransacaoBruta[], projetoId: string, regras: RegraUsuario[] = [], caixa?: ConfigFatura): GastosDoProjeto {
  const compras: CompraDoProjeto[] = []
  for (const t of transacoes) {
    if (t.projeto?.projetoId !== projetoId) continue
    const c = classificar(t, regras)
    if (!podeMarcarProjeto(c.natureza)) continue
    compras.push({ id: t.id, descricao: t.descricao, data: t.data, mes: mesDaCompra(t, c.mes, caixa), valor: reais(centavos(-c.fluxo)), itemId: t.projeto.itemId, grupo: c.grupo, parcelada: Boolean(t.parcela ?? detectarParcela(t.descricao)) })
  }
  compras.sort((a, b) => (a.data < b.data ? 1 : -1))

  let total = 0
  let semItem = 0
  const porItem = new Map<string, number>()
  const porMes = new Map<string, number>()
  for (const c of compras) {
    const v = centavos(c.valor)
    total += v
    if (c.itemId) porItem.set(c.itemId, (porItem.get(c.itemId) ?? 0) + v)
    else semItem += v
    porMes.set(c.mes, (porMes.get(c.mes) ?? 0) + v)
  }
  return {
    total: reais(total),
    porItem: Object.fromEntries([...porItem].map(([id, v]) => [id, reais(v)])),
    semItem: reais(semItem),
    porMes: [...porMes].sort(([a], [b]) => a.localeCompare(b)).map(([mes, v]) => ({ mes, valor: reais(v) })),
    compras,
  }
}

export type LinhaPrevistoGasto = { id: string; nome: string; previsto: number; gasto: number; falta: number }
export type PrevistoXGasto = {
  linhas: LinhaPrevistoGasto[]
  // Gasto marcado no projeto sem item: entra no total, mas não tem previsto.
  semItem: number
  previsto: number
  gasto: number
  // Previsto menos gasto. Negativo = passou do previsto.
  falta: number
}

// Previsto x gasto por item e no total do projeto.
export function previstoXGasto(orcamento: Orcamento, gastos: GastosDoProjeto): PrevistoXGasto {
  const linhas = orcamento.itens.map((i) => {
    const gasto = gastos.porItem[i.id] ?? 0
    return { id: i.id, nome: i.nome, previsto: i.total, gasto, falta: reais(centavos(i.total) - centavos(gasto)) }
  })
  return { linhas, semItem: gastos.semItem, previsto: orcamento.total, gasto: gastos.total, falta: reais(centavos(orcamento.total) - centavos(gastos.total)) }
}

export type CompraAvulsa = { id: string; descricao: string; data: string; valor: number; parcelada: boolean }

// Compras recentes que ainda não são de nenhum projeto: a lista de "Adicionar compra" na tela do projeto.
// Só gasto de verdade (nada de transferência, pagamento de fatura ou entrada), da mais nova para a mais antiga.
export function comprasSemProjeto(transacoes: readonly TransacaoBruta[], regras: RegraUsuario[] = [], limite = 30): CompraAvulsa[] {
  const lista: CompraAvulsa[] = []
  for (const t of transacoes) {
    if (t.projeto) continue
    const c = classificar(t, regras)
    if (c.natureza !== 'gasto') continue
    lista.push({ id: t.id, descricao: t.descricao, data: t.data, valor: reais(centavos(-c.fluxo)), parcelada: Boolean(t.parcela ?? detectarParcela(t.descricao)) })
  }
  return lista.sort((a, b) => (a.data < b.data ? 1 : -1)).slice(0, limite)
}
