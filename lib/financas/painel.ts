import { resumoDoMes } from './resumo-mes'
import type { ConfigFatura } from './fatura'
import { deslocarMes } from './periodo'
import type { RegraUsuario, ResumoMes, TransacaoBruta } from './tipos'

export type LinhaPainel = { grupo: string; total: number; quantidade: number; anterior: number }
export type RevisaoItem = { id: string; descricao: string; valor: number; nota?: string | null; ocultaAte?: string | null }

export type Painel = {
  resumo: ResumoMes
  linhas: LinhaPainel[]
  revisar: RevisaoItem[]
  mesAnteriorTemDados: boolean
}

// Junta o mês pedido com o anterior (para comparar) e separa o que precisa de revisão.
export function montarPainel(transacoes: TransacaoBruta[], mes: string, regras: RegraUsuario[] = [], caixa?: ConfigFatura): Painel {
  const resumo = resumoDoMes(transacoes, mes, regras, caixa)
  const anterior = resumoDoMes(transacoes, deslocarMes(mes, -1), regras, caixa)
  const doAnterior = new Map(anterior.porGrupo.map((g) => [g.grupo, g.total]))
  const porId = new Map(transacoes.map((t) => [t.id, t]))
  return {
    resumo,
    linhas: resumo.porGrupo.map((g) => ({ ...g, anterior: doAnterior.get(g.grupo) ?? 0 })),
    revisar: resumo.paraRevisar.slice(0, 5).flatMap((id) => {
      const t = porId.get(id)
      return t ? [{ id, descricao: t.descricao, valor: Math.abs(t.valor), nota: t.nota ?? null, ocultaAte: t.ocultaAte ?? null }] : []
    }),
    mesAnteriorTemDados: anterior.porGrupo.length > 0 || anterior.entrou > 0,
  }
}
