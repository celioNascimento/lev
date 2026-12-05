import { classificar, diaLocal } from './classificar'
import type { RegraUsuario, TransacaoBruta } from './tipos'

// Tags nos gastos (ex.: "Viagem Gramado"). Funções puras. Uma tag "fora da média" continua valendo no mês e no total,
// mas as compras dela não entram nas médias (reserva) nem nos tetos sugeridos.

export type Tag = { id: string; nome: string; foraDaMedia: boolean; inicio: string | null; fim: string | null }

export type CompraDaTag = { id: string; descricao: string; dia: string; valor: number; grupo: string }

// Só gasto de verdade: não conta entrada, pagamento de fatura nem transferência entre contas suas.
function comoCompra(t: TransacaoBruta, regras: RegraUsuario[]): CompraDaTag | null {
  const c = classificar(t, regras)
  if (c.natureza !== 'gasto') return null
  return { id: t.id, descricao: t.descricao, dia: diaLocal(t.data), valor: Math.round(-c.fluxo * 100) / 100, grupo: c.grupo }
}

// As compras do período da tag que ainda não têm a tag: o Levia sugere e a pessoa confirma.
export function sugestoesDoPeriodo(transacoes: TransacaoBruta[], tag: Tag, regras: RegraUsuario[] = []): CompraDaTag[] {
  if (!tag.inicio || !tag.fim) return []
  const { inicio, fim } = tag
  return transacoes
    .filter((t) => !t.tags?.includes(tag.id) && !t.reservada && !t.ocultaAte)
    .map((t) => comoCompra(t, regras))
    .filter((c): c is CompraDaTag => c !== null && c.dia >= inicio && c.dia <= fim)
    .sort((a, b) => (a.dia === b.dia ? b.valor - a.valor : a.dia < b.dia ? -1 : 1))
}

export type ResumoDaTag = {
  compras: CompraDaTag[]
  total: number
  quantidade: number
  maior: number
  porGrupo: { grupo: string; total: number }[]
}

export function resumoDaTag(transacoes: TransacaoBruta[], tagId: string, regras: RegraUsuario[] = []): ResumoDaTag {
  const compras = transacoes
    .filter((t) => t.tags?.includes(tagId))
    .map((t) => comoCompra(t, regras))
    .filter((c): c is CompraDaTag => c !== null)
    .sort((a, b) => (a.dia === b.dia ? b.valor - a.valor : a.dia < b.dia ? -1 : 1))
  const grupos = new Map<string, number>()
  for (const c of compras) grupos.set(c.grupo, (grupos.get(c.grupo) ?? 0) + c.valor)
  return {
    compras,
    total: Math.round(compras.reduce((s, c) => s + c.valor, 0) * 100) / 100,
    quantidade: compras.length,
    maior: compras.reduce((m, c) => Math.max(m, c.valor), 0),
    porGrupo: [...grupos].map(([grupo, total]) => ({ grupo, total: Math.round(total * 100) / 100 })).sort((a, b) => b.total - a.total),
  }
}

// As compras que têm alguma tag "fora da média" (ou não): usado pela leitura para marcar cada movimentação.
export function estaForaDaMedia(tagsDaCompra: string[], tags: Tag[]): boolean {
  return tags.some((t) => t.foraDaMedia && tagsDaCompra.includes(t.id))
}
