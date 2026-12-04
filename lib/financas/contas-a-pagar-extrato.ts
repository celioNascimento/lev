import { classificar, diaLocal } from './classificar'
import type { OcorrenciaConta } from './contas-a-pagar'
import type { RegraUsuario, TransacaoBruta } from './tipos'

// Casar as contas a pagar com o que chegou no extrato. Funções puras: só sugerem; quem decide é a pessoa.
//  - "Parece paga": conta ainda não paga, com uma saída parecida no extrato (valor até 10% do estimado, até 5 dias do vencimento).
//  - "Parece o mesmo pagamento": conta paga em dinheiro (gasto manual criado pelo Lev) e agora o extrato trouxe uma saída
//    de valor igual, até 5 dias do dia do pagamento. Evita contar o mesmo pagamento duas vezes.

export const JANELA_DIAS_EXTRATO = 5
export const TOLERANCIA_DO_ESTIMADO = 0.1

export type SaidaDoExtrato = { id: string; dia: string; valor: number; descricao: string } // valor sempre positivo
export type Recusa = { contaId: string; competencia: string; transacaoId: string }
export type Correspondencia = {
  tipo: 'sugestao' | 'duplicidade'
  contaId: string
  competencia: string
  transacaoId: string
  descricao: string
  dia: string // dia da saída no extrato (AAAA-MM-DD)
  valor: number
}

const centavos = (n: number) => Math.round(n * 100) / 100
const diasEntre = (a: string, b: string) => Math.abs(Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000))

// Saídas de conta corrente que vieram do banco (ou do extrato importado): gasto de verdade, não manual, não escondida, não dividida.
// Compras no cartão ficam de fora (a fatura já cuida delas) e pagamentos de fatura ou dinheiro entre contas suas também.
export function saidasDoExtrato(transacoes: TransacaoBruta[], regras: RegraUsuario[] = []): SaidaDoExtrato[] {
  return transacoes.flatMap((t) => {
    if (t.contaTipo !== 'BANK' || t.manual || t.reservada || t.parte) return []
    const c = classificar(t, regras)
    if (c.natureza !== 'gasto' || !(c.fluxo < 0)) return []
    return [{ id: t.id, dia: diaLocal(t.data), valor: centavos(-c.fluxo), descricao: t.descricao }]
  })
}

type Pedido = {
  ocorrencias: OcorrenciaConta[]
  saidas: SaidaDoExtrato[]
  vinculadas: ReadonlySet<string> // saídas que já pertencem a algum pagamento
  recusadas: Recusa[]
}

const foiRecusada = (rs: Recusa[], o: { contaId: string; competencia: string }, id: string) =>
  rs.some((r) => r.contaId === o.contaId && r.competencia === o.competencia && r.transacaoId === id)

// Uma saída serve a uma conta só. Primeiro as duplicidades (valor exato, mais certas), depois as sugestões.
export function acharCorrespondencias({ ocorrencias, saidas, vinculadas, recusadas }: Pedido): Correspondencia[] {
  const usadas = new Set(vinculadas)
  const saida: Correspondencia[] = []
  const nova = (tipo: Correspondencia['tipo'], o: OcorrenciaConta, s: SaidaDoExtrato): Correspondencia => ({ tipo, contaId: o.contaId, competencia: o.competencia, transacaoId: s.id, descricao: s.descricao, dia: s.dia, valor: s.valor })

  for (const o of ocorrencias) {
    const p = o.pagamento
    if (!p || p.forma !== 'dinheiro' || !p.transacaoId) continue
    const achada = saidas
      .filter((s) => !usadas.has(s.id) && !foiRecusada(recusadas, o, s.id) && centavos(s.valor) === centavos(p.valorReal) && diasEntre(s.dia, p.pagoEm) <= JANELA_DIAS_EXTRATO)
      .sort((a, b) => diasEntre(a.dia, p.pagoEm) - diasEntre(b.dia, p.pagoEm))[0]
    if (achada) {
      usadas.add(achada.id)
      saida.push(nova('duplicidade', o, achada))
    }
  }

  for (const o of [...ocorrencias].sort((a, b) => (a.vencimento < b.vencimento ? -1 : 1))) {
    if (o.pagamento) continue
    const limite = o.valorEstimado * TOLERANCIA_DO_ESTIMADO + 0.005
    const achada = saidas
      .filter((s) => !usadas.has(s.id) && !foiRecusada(recusadas, o, s.id) && Math.abs(s.valor - o.valorEstimado) <= limite && diasEntre(s.dia, o.vencimento) <= JANELA_DIAS_EXTRATO)
      .sort((a, b) => Math.abs(a.valor - o.valorEstimado) - Math.abs(b.valor - o.valorEstimado) || diasEntre(a.dia, o.vencimento) - diasEntre(b.dia, o.vencimento))[0]
    if (achada) {
      usadas.add(achada.id)
      saida.push(nova('sugestao', o, achada))
    }
  }
  return saida
}
