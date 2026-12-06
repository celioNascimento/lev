import { classificar, diaLocal, mesLocal } from './classificar'
import { proximoVencimento, type ConfigFatura } from './fatura'
import { deslocarMes } from './periodo'
import type { RegraUsuario, TransacaoBruta } from './tipos'

// O mês pelo caixa, em quatro números simples: entrou, saiu da conta, fatura do mês e o que sobrou.
// O cartão nunca entra no mês da compra: entra a fatura, no mês em que ela vence. Funções puras.

const centavos = (n: number) => Math.round(n * 100) / 100

export type PagamentoFatura = {
  id: string
  dia: string // AAAA-MM-DD em que saiu da conta
  valor: number // positivo
  mesPago: string // AAAA-MM do dia do pagamento
  mesFatura: string // mês em que conta (o escolhido, ou a sugestão pelo vencimento)
  mesSugerido: string
  confirmado: boolean // a pessoa escolheu o mês
  cartaoId: string | null // cartão que a pessoa disse que foi pago (vazio = não informado)
}

export type ResumoCaixa = {
  mes: string
  entrou: number
  saiu: number
  fatura: number // pagamentos do mês, ou a fatura aberta quando ainda não foi paga
  faturaPaga: boolean
  faturaAberta: boolean // true: o valor é da fatura em aberto (ainda não paga)
  sobrou: number
  pagamentos: PagamentoFatura[] // pagos neste mês ou que contam neste mês
}

// Mês em que a fatura vence, a partir do dia do pagamento (pagou até o vencimento: é a fatura deste mês).
export function mesSugeridoDoPagamento(dia: string, config: ConfigFatura): string {
  return proximoVencimento(dia, config).slice(0, 7)
}

// Mês da fatura que ainda está aberta hoje: a que vence no próximo vencimento.
export const mesDaFaturaAberta = (hoje: string, config: ConfigFatura): string => proximoVencimento(hoje, config).slice(0, 7)

export function pagamentosDeFatura(transacoes: TransacaoBruta[], config: ConfigFatura): PagamentoFatura[] {
  return transacoes
    .filter((t) => t.contaTipo === 'BANK' && !t.manual && classificar(t).natureza === 'pagamento_fatura' && t.valor < 0)
    .map((t) => {
      const dia = diaLocal(t.data)
      const mesSugerido = mesSugeridoDoPagamento(dia, config)
      return { id: t.id, dia, valor: centavos(-t.valor), mesPago: mesLocal(t.data), mesFatura: t.mesFatura ?? mesSugerido, mesSugerido, confirmado: Boolean(t.mesFatura), cartaoId: t.cartaoPago ?? null }
    })
    .sort((a, b) => (a.dia < b.dia ? 1 : -1))
}

export function resumoCaixa(
  transacoes: TransacaoBruta[],
  mes: string,
  hoje: string,
  config: ConfigFatura,
  // Fatura em aberto informada pelo cartão (soma dos cartões), ou null se não houver cartão.
  faturaAberta: number | null,
  regras: RegraUsuario[] = [],
): ResumoCaixa {
  let entrou = 0
  let saiu = 0
  for (const t of transacoes) {
    if (t.contaTipo !== 'BANK') continue
    const c = classificar(t, regras)
    // O Caixa é o dinheiro que saiu da conta: vale a data real, mesmo que a pessoa tenha movido o gasto de mês.
    if (mesLocal(t.data) !== mes) continue
    if (c.natureza === 'entrada') entrou += c.fluxo
    else if (c.natureza === 'gasto') saiu -= c.fluxo
  }

  const todos = pagamentosDeFatura(transacoes, config)
  const doMes = todos.filter((p) => p.mesFatura === mes)
  const pago = doMes.reduce((s, p) => s + p.valor, 0)
  // Ainda não pagou e é a fatura que está aberta agora: mostra o valor em aberto.
  const emAberto = doMes.length === 0 && mes === mesDaFaturaAberta(hoje, config) && faturaAberta !== null && faturaAberta > 0
  const fatura = emAberto ? (faturaAberta ?? 0) : pago

  return {
    mes,
    entrou: centavos(entrou),
    saiu: centavos(saiu),
    fatura: centavos(fatura),
    faturaPaga: doMes.length > 0,
    faturaAberta: emAberto,
    sobrou: centavos(entrou - saiu - fatura),
    pagamentos: todos.filter((p) => p.mesFatura === mes || p.mesPago === mes),
  }
}

// Os dois meses que a pessoa pode escolher para um pagamento: o do dia em que pagou e o seguinte.
export const opcoesDoMes = (p: Pick<PagamentoFatura, 'mesPago'>): [string, string] => [p.mesPago, deslocarMes(p.mesPago, 1)]
