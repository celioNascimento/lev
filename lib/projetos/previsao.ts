import type { ProjetoPlanejado } from '@/lib/financas/previsao-projetos'
import type { ItemProjeto, PrevistoItem, Projeto, StatusProjeto } from './tipos'

// Prepara os projetos para a previsão dos meses futuros. Função pura: recebe o que veio do banco e devolve só o que a previsão usa.
// Só projetos em planejamento ou andamento contam; concluído e cancelado ficam de fora.

const STATUS_NA_PREVISAO: readonly StatusProjeto[] = ['planejando', 'andando']

export function projetosParaPrevisao(projetos: readonly Projeto[], itens: readonly ItemProjeto[], previstos: readonly PrevistoItem[]): ProjetoPlanejado[] {
  const previstoDoItem = new Map<string, Record<string, number>>()
  for (const p of previstos) {
    const meses = previstoDoItem.get(p.itemId) ?? {}
    meses[p.mes] = Math.round(((meses[p.mes] ?? 0) + p.valor) * 100) / 100
    previstoDoItem.set(p.itemId, meses)
  }
  return projetos
    .filter((p) => STATUS_NA_PREVISAO.includes(p.status))
    .map((p) => ({
      id: p.id,
      nome: p.nome,
      itens: itens.filter((i) => i.projetoId === p.id).map((i) => ({ id: i.id, previsto: previstoDoItem.get(i.id) ?? {} })),
    }))
}
