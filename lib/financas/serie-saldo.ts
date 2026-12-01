import { diaLocal, fluxoNormalizado, horaLocal } from './classificar'
import { diaMesCurto, eixoDoMes } from './eixo-saldo'
import { diasNoMesDe } from './fatura'
import type { SaldosFuturos } from './saldos-futuros'
import type { TransacaoBruta } from './tipos'

// A linha do saldo das contas para o gráfico do topo. Funções puras.
// Cada movimentação da conta é um ponto: o saldo logo depois dela é o saldo de hoje menos o que se movimentou depois (mesmo critério de
// `saldosDoMes` e do extrato). Pagar a luz hoje e o condomínio amanhã dão dois pontos, cada um com o saldo daquele momento.

const centavos = (n: number) => Math.round(n * 100) / 100

// `dia` é a posição no eixo de baixo, em dias, com fração (0 = começo da janela; 12h do dia 1 = 0,5). Não é mais só o número do dia.
export type PontoSaldo = { dia: number; saldo: number }

export type SerieSaldo = {
  diasNoMes: number // tamanho do eixo de baixo em dias: o mês inteiro, ou até agora na janela dos últimos 7 dias
  reais: PontoSaldo[] // o que já aconteceu (linha cheia)
  previstos: PontoSaldo[] // do último ponto real (ou do começo) até o previsto do fim do mês (linha tracejada)
  eixo?: { x: number; texto: string }[] // rótulos de baixo (dd/mm); sem ele, o gráfico usa os do mês inteiro
  marcar?: 'todos' | 'extremos' // bolinhas em todos os pontos (últimos 7 dias) ou só no começo e no fim (mês inteiro)
}

type Pedido = {
  transacoes: TransacaoBruta[] // só as das contas do banco entram (cartão é ignorado)
  saldoAtual: number
  mes: string // AAAA-MM de um mês que já fechou
}

const DIAS_DA_JANELA = 7
const MINUTOS_NO_DIA = 24 * 60

// Dias inteiros entre duas datas AAAA-MM-DD (b − a).
function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}

// Dia (AAAA-MM-DD) deslocado `n` dias; negativo = para trás.
function somarDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

type Movimento = { dia: string; x: number; fluxo: number; quando: number }

// Posição de um instante no eixo que começa em `inicio` (AAAA-MM-DD, 0h no fuso da casa). Lançamento à mão não tem hora: vale o meio-dia.
function posicao(t: TransacaoBruta, inicio: string): number {
  const [h, m] = t.manual ? [12, 0] : horaLocal(t.data).split(':').map(Number)
  return diasEntre(inicio, diaLocal(t.data)) + (h * 60 + m) / MINUTOS_NO_DIA
}

// Movimentações da conta corrente com fluxo diferente de zero, da mais antiga para a mais nova.
function movimentos(transacoes: readonly TransacaoBruta[], inicio: string): Movimento[] {
  return transacoes
    .filter((t) => t.contaTipo === 'BANK' && fluxoNormalizado(t) !== 0)
    .map((t) => ({ dia: diaLocal(t.data), x: posicao(t, inicio), fluxo: fluxoNormalizado(t), quando: Date.parse(t.data) }))
    .sort((a, b) => a.quando - b.quando)
}

// Do saldo do começo da janela, um ponto por movimentação dentro dela (saldo logo depois) e o ponto do fim. Movimentações no mesmo instante
// viram um ponto só (o saldo depois da última).
function pontos(fimX: number, saldoNoInicio: number, dentro: Movimento[], saldoNoFim: number): PontoSaldo[] {
  const lista: PontoSaldo[] = [{ dia: 0, saldo: centavos(saldoNoInicio) }]
  let saldo = saldoNoInicio
  for (const m of dentro) {
    saldo += m.fluxo
    const p = { dia: Math.min(Math.max(m.x, 0), fimX), saldo: centavos(saldo) }
    if (lista[lista.length - 1].dia === p.dia) lista[lista.length - 1] = p
    else lista.push(p)
  }
  const fim = { dia: fimX, saldo: centavos(saldoNoFim) }
  if (lista[lista.length - 1].dia === fim.dia) lista[lista.length - 1] = fim
  else lista.push(fim)
  return lista
}

// Mês fechado: do saldo do começo ao saldo do fim, com um ponto por movimentação. O mês em andamento usa `serieSemana`;
// o mês futuro não tem movimentação (use `serieFutura`).
export function serieDoMes({ transacoes, saldoAtual, mes }: Pedido): SerieSaldo {
  const diasNoMes = diasNoMesDe(mes)
  const inicio = `${mes}-01`
  const ultimoDia = `${mes}-${String(diasNoMes).padStart(2, '0')}`
  const todos = movimentos(transacoes, inicio)
  const saldoNoInicio = saldoAtual - todos.filter((m) => m.dia >= inicio).reduce((s, m) => s + m.fluxo, 0)
  const saldoNoFim = saldoAtual - todos.filter((m) => m.dia > ultimoDia).reduce((s, m) => s + m.fluxo, 0)
  const dentro = todos.filter((m) => m.dia >= inicio && m.dia <= ultimoDia)
  return { diasNoMes, reais: pontos(diasNoMes, saldoNoInicio, dentro, saldoNoFim), previstos: [], eixo: eixoDoMes(mes, diasNoMes), marcar: 'extremos' }
}

// Mês futuro: só há o começo e o fim estimados, ligados por uma linha tracejada.
export function serieFutura(mes: string, saldos: SaldosFuturos): SerieSaldo {
  const diasNoMes = diasNoMesDe(mes)
  return { diasNoMes, reais: [], previstos: [{ dia: 0, saldo: saldos.inicial }, { dia: diasNoMes, saldo: saldos.previsto }], eixo: eixoDoMes(mes, diasNoMes), marcar: 'extremos' }
}

// Mês em andamento: os últimos 7 dias (do começo do 7º dia atrás até agora), um ponto por movimentação. A janela pode atravessar a virada do mês.
// `agora` (ISO) marca o fim da linha; sem ele, vale o fim de hoje. Sem linha prevista: o previsto do fim do mês continua nos números do topo.
export function serieSemana({ transacoes, saldoAtual, hoje, agora }: { transacoes: TransacaoBruta[]; saldoAtual: number; hoje: string; agora?: string }): SerieSaldo {
  const dias = Array.from({ length: DIAS_DA_JANELA }, (_, i) => somarDias(hoje, i - (DIAS_DA_JANELA - 1)))
  const inicio = dias[0]
  const todos = movimentos(transacoes, inicio)
  const fimX = agora ? Math.max(DIAS_DA_JANELA - 1, diasEntre(inicio, diaLocal(agora)) + (Number(horaLocal(agora).split(':')[0]) * 60 + Number(horaLocal(agora).split(':')[1])) / MINUTOS_NO_DIA) : DIAS_DA_JANELA
  const saldoNoInicio = saldoAtual - todos.filter((m) => m.dia >= inicio).reduce((s, m) => s + m.fluxo, 0)
  const dentro = todos.filter((m) => m.dia >= inicio && m.dia <= hoje)
  const reais = pontos(fimX, saldoNoInicio, dentro, saldoAtual)
  return { diasNoMes: fimX, reais, previstos: [], eixo: dias.map((dia, i) => ({ x: i, texto: diaMesCurto(dia) })), marcar: 'todos' }
}
