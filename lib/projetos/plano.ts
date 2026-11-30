import type { Orcamento } from './orcamento'
import type { NotaMes } from './tipos'

// Plano mês a mês de um projeto. Função pura: junta o previsto (por item) e a nota de cada mês.
// Um mês aparece se tiver valor previsto OU nota. Do mais antigo ao mais novo.

export type CartaoMes = {
  mes: string
  total: number
  itens: { nome: string; valor: number }[]
  nota: string
}

export function montarPlano(orcamento: Orcamento, notas: readonly NotaMes[]): CartaoMes[] {
  const total = new Map(orcamento.porMes.map((m) => [m.mes, m.valor]))
  const itensDoMes = new Map<string, { nome: string; valor: number }[]>()
  for (const item of orcamento.itens) {
    for (const m of item.meses) itensDoMes.set(m.mes, [...(itensDoMes.get(m.mes) ?? []), { nome: item.nome, valor: m.valor }])
  }
  const notaDoMes = new Map(notas.map((n) => [n.mes, n.nota]))
  const meses = [...new Set([...total.keys(), ...notaDoMes.keys()])].sort((a, b) => a.localeCompare(b))
  return meses.map((mes) => ({ mes, total: total.get(mes) ?? 0, itens: itensDoMes.get(mes) ?? [], nota: notaDoMes.get(mes) ?? '' }))
}
