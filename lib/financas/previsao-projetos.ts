// O que os projetos ainda vão pedir de dinheiro em um mês. Função pura, sem banco nem rede.
//
// O Célio diz quanto planeja gastar em cada item de um projeto em cada mês (o "previsto"). O que já foi comprado e marcado como
// daquele item, no mesmo mês de caixa, é descontado, para não contar a mesma compra duas vezes (uma na fatura, outra aqui).
// O desconto é feito por item: passar do previsto em um item não esconde o que ainda falta de outro. Compra marcada sem item
// não desconta nenhum previsto.

const centavos = (n: number) => Math.round(n * 100)
const reais = (c: number) => c / 100

// Um projeto em planejamento ou andamento, com o previsto de cada item (mês AAAA-MM -> valor em reais).
export type ProjetoPlanejado = {
  id: string
  nome: string
  itens: { id: string; previsto: Record<string, number> }[]
}

// Gasto marcado de um projeto que cai no mês pedido (compra real ou parcela já projetada). `valor` em reais; estorno é negativo.
export type GastoMarcado = { projetoId: string; itemId: string | null; valor: number }

export type ProjetoDoMes = {
  projetoId: string
  nome: string
  previsto: number // soma do previsto dos itens neste mês
  jaGasto: number // o que já foi marcado nesses mesmos itens, neste mês
  falta: number // o que ainda deve sair: por item, nunca negativo
}

export type ProjetosDoMes = { total: number; porProjeto: ProjetoDoMes[] }

export function projetosDoMes(planejados: readonly ProjetoPlanejado[], gastos: readonly GastoMarcado[], mes: string): ProjetosDoMes {
  const porProjeto: ProjetoDoMes[] = []
  let total = 0
  for (const projeto of planejados) {
    let previsto = 0
    let jaGasto = 0
    let falta = 0
    for (const item of projeto.itens) {
      const p = centavos(item.previsto[mes] ?? 0)
      if (p <= 0) continue
      const g = gastos.filter((x) => x.projetoId === projeto.id && x.itemId === item.id).reduce((s, x) => s + centavos(x.valor), 0)
      previsto += p
      jaGasto += g
      falta += Math.max(0, p - g)
    }
    if (previsto <= 0) continue
    total += falta
    porProjeto.push({ projetoId: projeto.id, nome: projeto.nome, previsto: reais(previsto), jaGasto: reais(jaGasto), falta: reais(falta) })
  }
  porProjeto.sort((a, b) => b.falta - a.falta)
  return { total: reais(total), porProjeto }
}
