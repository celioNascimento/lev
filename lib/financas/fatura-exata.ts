import { classificar, diaLocal, horaDoLancamento } from './classificar'
import { diasNoMesDe, fechamentoDaFatura, mesDoCaixa, type ConfigFatura } from './fatura'
import { deslocarMes } from './periodo'
import type { TransacaoBruta } from './tipos'

// Fatura exata: o total que o app do cartão mostra manda. O Levia soma as compras que leu, mostra a diferença
// e deixa a pessoa dizer em qual fatura cada compra entra. Funções puras.

const centavos = (n: number) => Math.round(n * 100) / 100

export type ItemFatura = {
  id: string
  descricao: string
  valor: number // positivo = compra, negativo = estorno
  dia: string // AAAA-MM-DD
  hora?: string | null // HH:MM; vazio em lançamento manual
  estimada?: boolean // valor em reais estimado pela cotação do dia (compra em moeda estrangeira ainda sem valor do banco)
  mesFatura: string // fatura (mês do vencimento) em que o Levia está contando
  ajustada: boolean // a pessoa escolheu a fatura
  fechaDiferenca: boolean // trocar esta compra de fatura zera a diferença
}

export type SituacaoFatura = 'sem_total' | 'confere' | 'falta' | 'sobra'
export type StatusFatura = 'aberta' | 'fechada' | 'paga'

// Uma fatura numa lista: mês, valor e status (a folha "Faturas" do cartão).
export type ResumoFatura = { mes: string; valor: number; status: StatusFatura }

export type ConferenciaFatura = {
  mes: string
  totalApp: number | null
  fechamento: string // AAAA-MM-DD (o digitado, ou calculado pela configuração)
  vencimento: string
  soma: number
  diferenca: number | null // total do app − soma lida pelo Levia
  situacao: SituacaoFatura
  status: StatusFatura
  compras: ItemFatura[] // na fatura, da mais nova para a mais antiga
  vizinhas: ItemFatura[] // de faturas ao lado, as que mais perto do fechamento (candidatas a trocar)
}

const dataNoMes = (mes: string, dia: number) => `${mes}-${String(Math.min(dia, diasNoMesDe(mes))).padStart(2, '0')}`

// Fechamento e vencimento da fatura que vence em `mes`: o fechamento digitado, se houver, senão o da configuração.
export function datasDaFatura(mes: string, config: ConfigFatura): { fechamento: string; vencimento: string } {
  return { fechamento: fechamentoDaFatura(mes, config), vencimento: dataNoMes(mes, config.vencimento) }
}

const diasEntre = (a: string, b: string) => Math.abs(Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000

export function conferirFatura(
  transacoes: TransacaoBruta[],
  mes: string,
  hoje: string,
  config: ConfigFatura,
  digitada: { total: number; fechamento: string | null; vencimento: string | null } | null,
  paga: boolean,
): ConferenciaFatura {
  // O fechamento digitado desta fatura também decide quais compras entram nela.
  if (digitada?.fechamento) config = { ...config, fechamentos: { ...config.fechamentos, [mes]: digitada.fechamento } }
  const calculadas = datasDaFatura(mes, config)
  const fechamento = digitada?.fechamento ?? calculadas.fechamento
  const vencimento = digitada?.vencimento ?? calculadas.vencimento

  const todas: ItemFatura[] = []
  for (const t of transacoes) {
    if (t.contaTipo !== 'CREDIT') continue
    const c = classificar(t)
    if (c.natureza !== 'gasto' && c.natureza !== 'estorno') continue
    todas.push({ id: t.id, descricao: t.descricao, valor: centavos(-c.fluxo), dia: diaLocal(t.data), hora: horaDoLancamento(t), estimada: t.estimativa ? true : undefined, mesFatura: mesDoCaixa(t.data, config, t.faturaMes), ajustada: Boolean(t.faturaAjustada), fechaDiferenca: false })
  }

  const compras = todas.filter((i) => i.mesFatura === mes)
  const soma = centavos(compras.reduce((s, i) => s + i.valor, 0))
  const totalApp = digitada ? centavos(digitada.total) : null
  const diferenca = totalApp === null ? null : centavos(totalApp - soma)
  const situacao: SituacaoFatura = diferenca === null ? 'sem_total' : Math.abs(diferenca) < 0.005 ? 'confere' : diferenca > 0 ? 'falta' : 'sobra'

  // Falta dinheiro no Levia: procura uma compra de outra fatura com exatamente o valor que falta. Sobra: uma daqui que sobra.
  const marca = (i: ItemFatura, dentro: boolean): ItemFatura => ({
    ...i,
    fechaDiferenca: diferenca !== null && !(situacao === 'confere' || situacao === 'sem_total') && (dentro ? situacao === 'sobra' && Math.abs(i.valor + diferenca) < 0.005 : situacao === 'falta' && Math.abs(i.valor - diferenca) < 0.005),
  })
  const ordenarPorDia = (a: ItemFatura, b: ItemFatura) => (a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : 0)
  const vizinhas = todas
    .filter((i) => i.mesFatura === deslocarMes(mes, -1) || i.mesFatura === deslocarMes(mes, 1))
    .sort((a, b) => diasEntre(a.dia, fechamento) - diasEntre(b.dia, fechamento))
    .slice(0, 20)
    .map((i) => marca(i, false))

  return {
    mes,
    totalApp,
    fechamento,
    vencimento,
    soma,
    diferenca,
    situacao,
    status: paga ? 'paga' : hoje >= fechamento ? 'fechada' : 'aberta',
    compras: compras.sort(ordenarPorDia).map((i) => marca(i, true)),
    vizinhas,
  }
}
