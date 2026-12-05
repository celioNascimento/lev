import { pagamentosDeFatura, type PagamentoFatura } from './caixa'
import type { ConfigFatura } from './fatura'
import { conferirFatura, type ConferenciaFatura } from './fatura-exata'
import { deslocarMes } from './periodo'
import type { TransacaoBruta } from './tipos'

// Peças para olhar UM cartão entre vários. Funções puras.

// Compras do cartão pedido. Movimentações do banco ficam (os pagamentos de fatura saem delas).
export function transacoesDoCartao(transacoes: TransacaoBruta[], cartaoId: string): TransacaoBruta[] {
  return transacoes.filter((t) => t.contaTipo !== 'CREDIT' || t.contaId === cartaoId)
}

// Pagamentos que valem para este cartão: os que a pessoa disse que foram dele. Com um cartão só, os que ela não
// atribuiu a outro também valem, porque não há dúvida de qual foi pago.
export function pagamentosDoCartao(pagamentos: PagamentoFatura[], cartaoId: string, totalCartoes: number): PagamentoFatura[] {
  return pagamentos.filter((p) => p.cartaoId === cartaoId || (p.cartaoId === null && totalCartoes <= 1))
}

type Pedido = {
  transacoes: TransacaoBruta[]
  cartaoId: string
  totalCartoes: number
  mes: string // mês do vencimento
  hoje: string // AAAA-MM-DD
  config: ConfigFatura
  digitada: { total: number; fechamento: string | null; vencimento: string | null } | null
  pagaManual?: boolean // a pessoa marcou esta fatura como paga (pagamento fora da conta conectada)
}

// A fatura do mês de um cartão, conferida com o total digitado, com o status certo
// (paga quando há pagamento dele na conta conectada ou quando a pessoa marcou como paga).
export function faturaDoCartao({ transacoes, cartaoId, totalCartoes, mes, hoje, config, digitada, pagaManual = false }: Pedido): ConferenciaFatura {
  const doCartao = transacoesDoCartao(transacoes, cartaoId)
  const paga = pagaManual || pagamentosDoCartao(pagamentosDeFatura(doCartao, config), cartaoId, totalCartoes).some((p) => p.mesFatura === mes)
  return conferirFatura(doCartao, mes, hoje, config, digitada, paga)
}

// Limite, quanto já foi usado e quanto resta. Sem limite informado pelo banco: null.
export function limiteDoCartao(c: { limite: number | null; limiteDisponivel: number | null }): { limite: number; usado: number; disponivel: number } | null {
  if (c.limite === null || c.limite <= 0) return null
  const disponivel = c.limiteDisponivel ?? c.limite
  return { limite: c.limite, usado: Math.round((c.limite - disponivel) * 100) / 100, disponivel }
}

export type ValorFatura = {
  valor: number
  origem: 'app' | 'banco' | 'lev' // de onde vem o número mostrado como "a fatura"
  diferenca: number | null // valor mostrado − compras que o Levia leu (positivo = faltam compras no Levia)
}

// Que número mostrar como a fatura: o total digitado do app manda; sem ele, o saldo que o banco informa, mas
// SÓ enquanto a fatura está aberta (depois do fechamento o saldo mistura a fatura fechada com compras novas, que
// já são da próxima); sem os dois, a soma das compras que o Levia leu.
export function valorDaFatura(c: ConferenciaFatura, banco: number | null = null): ValorFatura {
  const centavos = (n: number) => Math.round(n * 100) / 100
  if (c.totalApp !== null) return { valor: c.totalApp, origem: 'app', diferenca: c.diferenca }
  if (banco !== null && banco > 0 && c.status === 'aberta') return { valor: centavos(banco), origem: 'banco', diferenca: centavos(banco - c.soma) }
  return { valor: c.soma, origem: 'lev', diferenca: null }
}

export type ProximaFatura = {
  mes: string // mês do vencimento da fatura que está aberta
  valor: number
}

// A fatura que já está aberta enquanto a anterior espera o pagamento: o limite usado no banco (que soma as duas)
// menos a fatura fechada. Só vale quando o total da fechada foi confirmado (digitado do app); sem ele, a diferença
// carregaria o erro da soma do Levia. Fatura aberta ou paga, sem limite ou sem sobra: null.
export function proximaFatura(c: ConferenciaFatura, usado: number | null): ProximaFatura | null {
  if (usado === null || c.status !== 'fechada') return null
  const fechada = valorDaFatura(c)
  if (fechada.origem !== 'app') return null
  const resto = Math.round((usado - fechada.valor) * 100) / 100
  return resto > 0 ? { mes: deslocarMes(c.mes, 1), valor: resto } : null
}

type PedidoCasa = {
  transacoes: TransacaoBruta[]
  cartoes: { id: string; faturaAtual: number }[]
  mes: string // mês do vencimento da fatura aberta
  hoje: string // AAAA-MM-DD
  config: ConfigFatura
  digitadas: { contaId: string; mes: string; total: number; fechamento: string | null; vencimento: string | null }[]
  pagas?: { contaId: string; mes: string }[] // faturas que a pessoa marcou como pagas à mão
}

// Fatura em aberto da casa (soma dos cartões), com a mesma regra do número da fatura em cada cartão.
// Cartão cuja fatura já está paga (no banco ou à mão) não entra: não há mais o que pagar. Sem cartão: null.
export function faturaEmAbertoDaCasa({ transacoes, cartoes, mes, hoje, config, digitadas, pagas = [] }: PedidoCasa): number | null {
  if (cartoes.length === 0) return null
  const soma = cartoes.reduce((s, c) => {
    const d = digitadas.find((f) => f.contaId === c.id && f.mes === mes) ?? null
    const pagaManual = pagas.some((p) => p.contaId === c.id && p.mes === mes)
    const conferencia = faturaDoCartao({ transacoes, cartaoId: c.id, totalCartoes: cartoes.length, mes, hoje, config, digitada: d, pagaManual })
    if (conferencia.status === 'paga') return s
    return s + valorDaFatura(conferencia, c.faturaAtual).valor
  }, 0)
  return Math.round(soma * 100) / 100
}
