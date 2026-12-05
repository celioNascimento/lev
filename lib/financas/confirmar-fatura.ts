import { classificar, diaLocal, horaDoLancamento } from './classificar'
import { comFechamentos, configEfetiva, fechamentoDaFatura, mesDoCaixa, proximoVencimento, type ConfigFatura } from './fatura'
import { datasDaFatura } from './fatura-exata'
import { deslocarMes } from './periodo'
import type { TransacaoBruta } from './tipos'

// Confirmar a fatura que fechou: o Levia mostra as compras perto do fechamento, a pessoa tica as que estão
// na fatura e informa o total do app. Funções puras: sem banco, sem rede, sem React.

const centavos = (n: number) => Math.round(n * 100) / 100

// Quantos dias antes e depois do fechamento entram na lista de conferência.
export const JANELA_DIAS = 3

// ---------------------------------------------------------------------------------------------
// 1) Quando existe uma fatura esperando confirmação (a marca na aba Cartão e o aviso nas telas)
// ---------------------------------------------------------------------------------------------

export type CartaoParaConfirmar = { id?: string; fechamento: string | null; vencimento: string | null; faturaAtual: number }

export type PedidoPendencia = {
  cartoes: CartaoParaConfirmar[]
  casa: ConfigFatura | null // configuração da casa
  porCartao: Record<string, ConfigFatura> // datas próprias de cada cartão
  faturas: { contaId: string; mes: string; fechamento: string | null }[] // totais já digitados do app
  pagas: { contaId: string; mes: string }[] // faturas marcadas como pagas à mão
  hoje: string // AAAA-MM-DD
}

export type FaturaPendente = { contaId: string; mes: string; fechamento: string }

// Fatura que já fechou, ainda não venceu, e cujo total o Levia não recebeu do app. Só a fatura aberta mais
// recente pode estar assim: depois do vencimento a pessoa já pagou e não adianta cobrar. Cartão sem saldo
// (sem uso) não conta, para não cobrar confirmação de um cartão parado.
export function faturasParaConfirmar({ cartoes, casa, porCartao, faturas, pagas, hoje }: PedidoPendencia): FaturaPendente[] {
  return cartoes.flatMap((c) => {
    if (!c.id || !(c.faturaAtual > 0)) return []
    const doCartao = faturas.filter((f) => f.contaId === c.id)
    const config = comFechamentos(configEfetiva(porCartao[c.id] ?? casa, { fechamentoISO: c.fechamento, vencimentoISO: c.vencimento }), doCartao)
    const mes = proximoVencimento(hoje, config).slice(0, 7)
    const { fechamento } = datasDaFatura(mes, config)
    if (hoje < fechamento) return []
    if (doCartao.some((f) => f.mes === mes)) return []
    if (pagas.some((p) => p.contaId === c.id && p.mes === mes)) return []
    return [{ contaId: c.id, mes, fechamento }]
  })
}

// ---------------------------------------------------------------------------------------------
// 2) A lista de compras perto do fechamento, com os tiques
// ---------------------------------------------------------------------------------------------

export type ItemConfirmacao = {
  id: string
  descricao: string
  valor: number // positivo = compra, negativo = estorno
  dia: string // AAAA-MM-DD
  hora?: string | null // HH:MM; vazio em lançamento manual
  atual: string // fatura (mês do vencimento) em que o Levia está contando hoje
  padrao: string // fatura em que a regra do fechamento colocaria a compra, sem escolha da pessoa
  ajustada: boolean // a pessoa já tinha escolhido a fatura desta compra
  estimativa?: { moeda: string; original: number; cotacao: number | null } | null // compra em moeda estrangeira ainda sem valor em reais do banco
}

const diasEntre = (a: string, b: string) => (Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000

// Compras do cartão de poucos dias antes a poucos dias depois do fechamento da fatura `mes`. Só entram as que
// hoje estão nesta fatura ou na seguinte, que são as duas escolhas possíveis. Da mais nova para a mais antiga.
// `config` já deve trazer os fechamentos digitados (comFechamentos).
export function itensDaConfirmacao(transacoes: TransacaoBruta[], mes: string, config: ConfigFatura): { fechamento: string; itens: ItemConfirmacao[] } {
  const fechamento = fechamentoDaFatura(mes, config)
  const proxima = deslocarMes(mes, 1)
  const itens: ItemConfirmacao[] = []
  for (const t of transacoes) {
    if (t.contaTipo !== 'CREDIT') continue
    const c = classificar(t)
    if (!t.estimativa && c.natureza !== 'gasto' && c.natureza !== 'estorno') continue
    const dia = diaLocal(t.data)
    if (Math.abs(diasEntre(dia, fechamento)) > JANELA_DIAS) continue
    const atual = mesDoCaixa(t.data, config, t.faturaMes)
    if (atual !== mes && atual !== proxima) continue
    itens.push({ id: t.id, descricao: t.descricao, valor: centavos(-c.fluxo), dia, hora: horaDoLancamento(t), atual, padrao: mesDoCaixa(t.data, config), ajustada: Boolean(t.faturaAjustada), estimativa: t.estimativa ?? null })
  }
  itens.sort((a, b) => (a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : (a.hora ?? '') < (b.hora ?? '') ? 1 : (a.hora ?? '') > (b.hora ?? '') ? -1 : a.id < b.id ? -1 : 1))
  return { fechamento, itens }
}

// Ponto de partida dos tiques: o que o Levia já conta nesta fatura.
export function marcadasIniciais(itens: ItemConfirmacao[], mes: string): Set<string> {
  return new Set(itens.filter((i) => i.atual === mes).map((i) => i.id))
}

// ---------------------------------------------------------------------------------------------
// 3) Soma ao vivo e o que gravar
// ---------------------------------------------------------------------------------------------

export type SituacaoConfirmacao = 'sem_total' | 'confere' | 'falta' | 'sobra'

export type ResumoConfirmacao = { soma: number; diferenca: number | null; situacao: SituacaoConfirmacao }

// Soma da fatura com os tiques atuais. `somaFatura` é o que o Levia conta hoje na fatura toda (conferirFatura);
// tira dela as compras da lista que hoje estão dentro e põe as que estão ticadas.
export function resumirConfirmacao(p: { somaFatura: number; itens: ItemConfirmacao[]; mes: string; marcadas: ReadonlySet<string>; totalApp: number | null }): ResumoConfirmacao {
  const jaDentro = p.itens.filter((i) => i.atual === p.mes).reduce((s, i) => s + i.valor, 0)
  const ticadas = p.itens.filter((i) => p.marcadas.has(i.id)).reduce((s, i) => s + i.valor, 0)
  const soma = centavos(p.somaFatura - jaDentro + ticadas)
  if (p.totalApp === null) return { soma, diferenca: null, situacao: 'sem_total' }
  const diferenca = centavos(p.totalApp - soma)
  const situacao: SituacaoConfirmacao = Math.abs(diferenca) < 0.005 ? 'confere' : diferenca > 0 ? 'falta' : 'sobra'
  return { soma, diferenca, situacao }
}

// mes = null: voltar ao padrão (apaga a escolha da pessoa); senão, a fatura escolhida.
export type Troca = { transacaoId: string; mes: string | null }

// Só o que mudou em relação ao que o Levia já contava. Compra ticada fica nesta fatura; desticada vai para a próxima.
// Se o destino é o que a regra já daria e havia uma escolha antiga, apaga a escolha (a regra volta a valer).
export function trocasDaConfirmacao(itens: ItemConfirmacao[], marcadas: ReadonlySet<string>, mes: string): Troca[] {
  const proxima = deslocarMes(mes, 1)
  const trocas: Troca[] = []
  for (const i of itens) {
    const destino = marcadas.has(i.id) ? mes : proxima
    if (destino === i.atual) continue
    trocas.push({ transacaoId: i.id, mes: i.ajustada && destino === i.padrao ? null : destino })
  }
  return trocas
}
