import { projetosDoMes, type GastoMarcado } from '@/lib/financas/previsao-projetos'
import type { ConfigFatura } from '@/lib/financas/fatura'
import type { RegraUsuario, TransacaoBruta } from '@/lib/financas/tipos'
import { gastosDoProjeto, previstoXGasto } from './gastos'
import { montarOrcamento } from './orcamento'
import { projetosParaPrevisao } from './previsao'
import type { ItemProjeto, PrevistoItem, Projeto } from './tipos'

// Resumo dos projetos para a tela inicial. Função pura: só projetos em planejamento ou andamento.

export type ResumoProjeto = {
  id: string
  nome: string
  previsto: number // orçamento total do projeto
  gasto: number // compras marcadas, de todos os meses
  falta: number // previsto menos gasto; negativo = passou do previsto
}

export type ResumoProjetosHome = {
  projetos: ResumoProjeto[]
  // O que ainda deve sair neste mês (por item, nunca negativo): a mesma regra da previsão dos meses futuros.
  faltaNoMes: number
}

type Pedido = {
  projetos: readonly Projeto[]
  itens: readonly ItemProjeto[]
  previstos: readonly PrevistoItem[]
  transacoes: readonly TransacaoBruta[]
  mes: string // mês de hoje, AAAA-MM
  regras?: RegraUsuario[]
  caixa?: ConfigFatura
}

export function resumoProjetosHome({ projetos, itens, previstos, transacoes, mes, regras = [], caixa }: Pedido): ResumoProjetosHome {
  const ativos = projetos.filter((p) => p.status === 'planejando' || p.status === 'andando')
  const planejados = projetosParaPrevisao(ativos, itens, previstos)
  const gastosMarcados: GastoMarcado[] = []

  const lista = ativos.map((p) => {
    const itensDoProjeto = itens.filter((i) => i.projetoId === p.id)
    const ids = new Set(itensDoProjeto.map((i) => i.id))
    const orcamento = montarOrcamento(itensDoProjeto, previstos.filter((x) => ids.has(x.itemId)))
    const gastos = gastosDoProjeto(transacoes, p.id, regras, caixa)
    for (const c of gastos.compras) if (c.mes === mes) gastosMarcados.push({ projetoId: p.id, itemId: c.itemId, valor: c.valor })
    const cmp = previstoXGasto(orcamento, gastos)
    return { id: p.id, nome: p.nome, previsto: cmp.previsto, gasto: cmp.gasto, falta: cmp.falta }
  })

  return { projetos: lista, faltaNoMes: projetosDoMes(planejados, gastosMarcados, mes).total }
}
