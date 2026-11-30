import { somarOpcoesEscolhidas, type LinkItem } from './links'
import type { ItemProjeto, PrevistoItem } from './tipos'

// Orçamento previsto de um projeto. Função pura: recebe os itens e o previsto de cada mês e devolve os totais.
// O gasto real (compras marcadas) chega na entrega seguinte. As opções escolhidas (links com preço) somam à parte.

export type MesPrevisto = { mes: string; valor: number }
export type LinhaOrcamento = {
  id: string
  nome: string
  total: number
  meses: MesPrevisto[]
  links: LinkItem[]
  // Soma dos preços das opções (links) escolhidas neste item, e quantas são. Separado do previsto.
  escolhido: number
  opcoesEscolhidas: number
}
export type Orcamento = {
  itens: LinhaOrcamento[]
  // Soma de todos os itens, mês a mês, do mais antigo ao mais novo.
  porMes: MesPrevisto[]
  total: number
  // Soma das opções escolhidas em todos os itens, e quantas são. Não mexe no previsto.
  totalEscolhido: number
  opcoesEscolhidas: number
}

const centavos = (v: number) => Math.round(v * 100)
const reais = (c: number) => c / 100

export function montarOrcamento(itens: readonly ItemProjeto[], previstos: readonly PrevistoItem[], links: readonly LinkItem[] = []): Orcamento {
  const porItem = new Map<string, Map<string, number>>()
  for (const p of previstos) {
    const meses = porItem.get(p.itemId) ?? new Map<string, number>()
    meses.set(p.mes, (meses.get(p.mes) ?? 0) + centavos(p.valor))
    porItem.set(p.itemId, meses)
  }

  const totalPorMes = new Map<string, number>()
  let total = 0
  let totalEscolhidoCentavos = 0
  let opcoesEscolhidas = 0
  const linhas = itens.map((item) => {
    const meses = [...(porItem.get(item.id) ?? new Map<string, number>())].sort(([a], [b]) => a.localeCompare(b))
    let soma = 0
    for (const [mes, c] of meses) {
      soma += c
      totalPorMes.set(mes, (totalPorMes.get(mes) ?? 0) + c)
    }
    total += soma
    const doItem = links.filter((l) => l.itemId === item.id)
    const escolhidas = somarOpcoesEscolhidas(doItem)
    totalEscolhidoCentavos += centavos(escolhidas.valor)
    opcoesEscolhidas += escolhidas.quantidade
    return {
      id: item.id,
      nome: item.nome,
      total: reais(soma),
      meses: meses.map(([mes, c]) => ({ mes, valor: reais(c) })),
      links: doItem,
      escolhido: escolhidas.valor,
      opcoesEscolhidas: escolhidas.quantidade,
    }
  })

  return {
    itens: linhas,
    porMes: [...totalPorMes].sort(([a], [b]) => a.localeCompare(b)).map(([mes, c]) => ({ mes, valor: reais(c) })),
    total: reais(total),
    totalEscolhido: reais(totalEscolhidoCentavos),
    opcoesEscolhidas,
  }
}

// Total previsto de cada projeto (para a lista). Item sem projeto conhecido é ignorado.
export function totalPrevistoPorProjeto(itens: readonly ItemProjeto[], previstos: readonly PrevistoItem[]): Map<string, number> {
  const projetoDoItem = new Map(itens.map((i) => [i.id, i.projetoId]))
  const centavosPorProjeto = new Map<string, number>()
  for (const p of previstos) {
    const projeto = projetoDoItem.get(p.itemId)
    if (!projeto) continue
    centavosPorProjeto.set(projeto, (centavosPorProjeto.get(projeto) ?? 0) + centavos(p.valor))
  }
  return new Map([...centavosPorProjeto].map(([id, c]) => [id, reais(c)]))
}
