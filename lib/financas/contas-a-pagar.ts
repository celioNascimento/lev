import { diaMes, diasNoMesDe } from './fatura'
import { deslocarMes, mesValido } from './periodo'
import { validarDataLancamento, validarNomeConta } from './manual'
import { validarGrupo, validarSub, validarValor, type Resultado } from './validar'

// Contas a pagar: regras puras (sem banco, sem rede, sem React). O que vence, em que mês, e se está paga.

export type Recorrencia = 'mensal' | 'anual' | 'avulsa'

export type ContaAPagar = {
  id: string
  nome: string
  grupo: string
  sub: string | null
  recorrencia: Recorrencia
  dia: number | null // mensal e anual
  mes: number | null // anual
  dataAvulsa: string | null // avulsa (AAAA-MM-DD)
  valorEstimado: number
  inicio: string // AAAA-MM
  fim: string | null // AAAA-MM, inclusive
  // Conta que o cartão já paga (ex.: assinatura): aparece na lista como lembrete, mas o valor já está na fatura,
  // então não entra em "Falta pagar", "Já pago", avisos nem sugestões do extrato.
  noCartao: boolean
  // Saída do extrato (ou compra do cartão) que originou a conta, quando ela não virou pagamento. Some o botão "É uma conta a pagar?" dessa saída.
  transacaoOrigemId: string | null
  // Valor de um mês específico, quando a pessoa ajustou só aquele mês (ex.: a fatura da luz chegou). Chave AAAA-MM.
  // Sem ajuste, o mês vale o estimado. Vem da tabela contas_a_pagar_valores (services/contas-a-pagar-repo.ts).
  valoresDoMes?: Readonly<Record<string, number>>
}

// O valor ajustado de um mês, como vem do banco.
export type ValorDoMes = { contaId: string; competencia: string; valor: number }

export type PagamentoConta = { contaId: string; competencia: string; valorReal: number; pagoEm: string; forma: 'banco' | 'dinheiro'; transacaoId: string | null }

export type SituacaoConta = 'paga' | 'atrasada' | 'hoje' | 'em_breve' | 'a_vencer' | 'no_cartao'

export type OcorrenciaConta = {
  tipo: 'conta'
  contaId: string
  nome: string
  grupo: string
  sub: string | null
  recorrencia: Recorrencia
  competencia: string // AAAA-MM
  vencimento: string // AAAA-MM-DD
  // O que se espera pagar NESTE mês: o valor ajustado do mês, se houver; senão o estimado da conta. É o que entra nas somas e avisos.
  valorEstimado: number
  // O estimado da conta (vale para os meses sem ajuste). É o que "Editar conta" mostra e muda.
  valorDaConta: number
  // Este mês tem valor próprio (diferente do estimado da conta).
  ajustadoNoMes: boolean
  pagamento: PagamentoConta | null
  situacao: SituacaoConta
}

// Quantos dias antes do vencimento a conta passa a aparecer como "vence em breve".
export const DIAS_EM_BREVE = 3

const centavos = (n: number) => Math.round(n * 100) / 100
const dias = (a: string, b: string) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000)
const dataNoMes = (mes: string, dia: number) => `${mes}-${String(Math.min(dia, diasNoMesDe(mes))).padStart(2, '0')}`

// A conta vale neste mês? (dentro do início e do fim, e, se anual, no mês certo; avulsa, só no mês da data)
export function ocorreEm(conta: ContaAPagar, competencia: string): boolean {
  if (competencia < conta.inicio) return false
  if (conta.fim !== null && competencia > conta.fim) return false
  if (conta.recorrencia === 'mensal') return true
  if (conta.recorrencia === 'anual') return Number(competencia.slice(5, 7)) === conta.mes
  return conta.dataAvulsa !== null && conta.dataAvulsa.slice(0, 7) === competencia
}

// Dia do vencimento da conta no mês (dia 31 em mês curto vira o último dia).
export function vencimentoNoMes(conta: ContaAPagar, competencia: string): string {
  if (conta.recorrencia === 'avulsa') return conta.dataAvulsa ?? dataNoMes(competencia, 1)
  return dataNoMes(competencia, conta.dia ?? 1)
}

export function situacaoDa(vencimento: string, paga: boolean, hoje: string): SituacaoConta {
  if (paga) return 'paga'
  if (vencimento < hoje) return 'atrasada'
  if (vencimento === hoje) return 'hoje'
  return dias(vencimento, hoje) <= DIAS_EM_BREVE ? 'em_breve' : 'a_vencer'
}

// O valor esperado da conta no mês: o ajustado, se a pessoa ajustou aquele mês; senão o estimado.
export function valorNoMes(conta: ContaAPagar, competencia: string): number {
  return conta.valoresDoMes?.[competencia] ?? conta.valorEstimado
}

// Junta às contas os valores ajustados de cada mês (os de contas que não estão na lista são ignorados).
export function comValoresDoMes<T extends ContaAPagar>(contas: T[], valores: ValorDoMes[]): T[] {
  if (valores.length === 0) return contas
  const porConta = new Map<string, Record<string, number>>()
  for (const v of valores) porConta.set(v.contaId, { ...porConta.get(v.contaId), [v.competencia]: v.valor })
  return contas.map((c) => (porConta.has(c.id) ? { ...c, valoresDoMes: porConta.get(c.id) } : c))
}

function ocorrencia(conta: ContaAPagar, competencia: string, pagamentos: PagamentoConta[], hoje: string): OcorrenciaConta {
  const vencimento = vencimentoNoMes(conta, competencia)
  const valor = valorNoMes(conta, competencia)
  const pagamento = pagamentos.find((p) => p.contaId === conta.id && p.competencia === competencia) ?? null
  return {
    tipo: 'conta',
    contaId: conta.id,
    nome: conta.nome,
    grupo: conta.grupo,
    sub: conta.sub,
    recorrencia: conta.recorrencia,
    competencia,
    vencimento,
    valorEstimado: valor,
    valorDaConta: conta.valorEstimado,
    ajustadoNoMes: valor !== conta.valorEstimado,
    pagamento,
    situacao: conta.noCartao ? 'no_cartao' : situacaoDa(vencimento, pagamento !== null, hoje),
  }
}

// A fatura do cartão que vence no mês, mostrada na mesma lista. Não se marca à mão aqui: o Levia já sabe se foi paga
// (pagamento na conta conectada ou marca na tela do cartão).
export type LinhaFatura = {
  tipo: 'fatura'
  cartaoId: string
  nome: string
  competencia: string
  vencimento: string
  valorEstimado: number
  pagamento: { valorReal: number } | null
  situacao: SituacaoConta
}

export type LinhaPagar = OcorrenciaConta | LinhaFatura

export function linhaDeFatura(f: { cartaoId: string; nome: string; competencia: string; vencimento: string; valor: number; paga: boolean }, hoje: string): LinhaFatura {
  return {
    tipo: 'fatura',
    cartaoId: f.cartaoId,
    nome: f.nome,
    competencia: f.competencia,
    vencimento: f.vencimento,
    valorEstimado: centavos(f.valor),
    pagamento: f.paga ? { valorReal: centavos(f.valor) } : null,
    situacao: situacaoDa(f.vencimento, f.paga, hoje),
  }
}

export const ordenarPorVencimento = <T extends { vencimento: string; nome: string }>(linhas: T[]): T[] =>
  [...linhas].sort((a, b) => (a.vencimento < b.vencimento ? -1 : a.vencimento > b.vencimento ? 1 : a.nome.localeCompare(b.nome, 'pt-BR')))

const porVencimento = (a: OcorrenciaConta, b: OcorrenciaConta) => (a.vencimento < b.vencimento ? -1 : a.vencimento > b.vencimento ? 1 : a.nome.localeCompare(b.nome, 'pt-BR'))

// As contas do mês, na ordem do vencimento.
export function ocorrenciasDoMes(contas: ContaAPagar[], pagamentos: PagamentoConta[], competencia: string, hoje: string): OcorrenciaConta[] {
  return contas.filter((c) => ocorreEm(c, competencia)).map((c) => ocorrencia(c, competencia, pagamentos, hoje)).sort(porVencimento)
}

// Meses anteriores ao pedido com conta vencida e sem pagamento, da mais antiga para a mais nova. Olha no máximo `ate` meses para trás.
export function atrasadasAntes(contas: ContaAPagar[], pagamentos: PagamentoConta[], competencia: string, hoje: string, ate = 12): OcorrenciaConta[] {
  const saida: OcorrenciaConta[] = []
  for (let i = ate; i >= 1; i--) {
    const mes = deslocarMes(competencia, -i)
    for (const o of ocorrenciasDoMes(contas, pagamentos, mes, hoje)) if (o.situacao === 'atrasada') saida.push(o)
  }
  return saida
}

export type ResumoContas = { falta: number; pago: number; faltam: number; pagas: number; atrasadas: number }

// Falta pagar soma o estimado das não pagas; já pago soma o valor real das pagas.
export function resumirContas(itens: { situacao: SituacaoConta; valorEstimado: number; pagamento: { valorReal: number } | null }[]): ResumoContas {
  let falta = 0
  let pago = 0
  let faltam = 0
  let pagas = 0
  let atrasadas = 0
  for (const i of itens) {
    if (i.situacao === 'no_cartao') continue // o valor já está na fatura do cartão
    if (i.situacao === 'paga') {
      pagas++
      pago += i.pagamento?.valorReal ?? i.valorEstimado
    } else {
      faltam++
      falta += i.valorEstimado
      if (i.situacao === 'atrasada') atrasadas++
    }
  }
  return { falta: centavos(falta), pago: centavos(pago), faltam, pagas, atrasadas }
}

// ---------------------------------------------------------------------------------------------
// Validação do que a pessoa digitou
// ---------------------------------------------------------------------------------------------

const falha = (erro: string): { ok: false; erro: string } => ({ ok: false, erro })

export type NovaConta = Omit<ContaAPagar, 'id' | 'fim'>

export function validarDia(v: unknown): Resultado<number> {
  const n = typeof v === 'string' ? Number(v.trim()) : v
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 31) return falha('Escolha o dia do vencimento (de 1 a 31).')
  return { ok: true, valor: n }
}

export function validarMesDoAno(v: unknown): Resultado<number> {
  const n = typeof v === 'string' ? Number(v.trim()) : v
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 12) return falha('Escolha o mês do vencimento.')
  return { ok: true, valor: n }
}

export function validarRecorrencia(v: unknown): Resultado<Recorrencia> {
  return v === 'mensal' || v === 'anual' || v === 'avulsa' ? { ok: true, valor: v } : falha('Escolha se a conta é mensal, anual ou avulsa.')
}

// Valida tudo antes de gravar. `hoje` é AAAA-MM-DD; a conta nova começa no mês de hoje (ou no mês da data, se avulsa e mais antiga).
export function validarNovaConta(e: { nome: unknown; grupo: unknown; sub?: unknown; recorrencia: unknown; dia?: unknown; mes?: unknown; data?: unknown; valorEstimado: unknown }, hoje: string): Resultado<NovaConta> {
  const nome = validarNomeConta(e.nome)
  if (!nome.ok) return nome
  const grupo = validarGrupo(e.grupo)
  if (!grupo.ok) return grupo
  const sub = validarSub(e.sub)
  if (!sub.ok) return sub
  const rec = validarRecorrencia(e.recorrencia)
  if (!rec.ok) return rec
  const valor = validarValor(e.valorEstimado)
  if (!valor.ok) return valor
  const base = { nome: nome.valor, grupo: grupo.valor, sub: sub.valor, recorrencia: rec.valor, valorEstimado: valor.valor, noCartao: false, transacaoOrigemId: null }
  const mesDeHoje = hoje.slice(0, 7)
  if (rec.valor === 'avulsa') {
    if (typeof e.data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(e.data) || new Date(`${e.data}T00:00:00Z`).toISOString().slice(0, 10) !== e.data) return falha('Escolha a data do vencimento.')
    if (e.data < '2000-01-01') return falha('Escolha uma data a partir de 2000.')
    if (e.data.slice(0, 4) > String(Number(hoje.slice(0, 4)) + 5)) return falha('Essa data está longe demais.')
    return { ok: true, valor: { ...base, dia: null, mes: null, dataAvulsa: e.data, inicio: e.data.slice(0, 7) < mesDeHoje ? e.data.slice(0, 7) : mesDeHoje } }
  }
  const dia = validarDia(e.dia)
  if (!dia.ok) return dia
  if (rec.valor === 'mensal') return { ok: true, valor: { ...base, dia: dia.valor, mes: null, dataAvulsa: null, inicio: mesDeHoje } }
  const mes = validarMesDoAno(e.mes)
  if (!mes.ok) return mes
  return { ok: true, valor: { ...base, dia: dia.valor, mes: mes.valor, dataAvulsa: null, inicio: mesDeHoje } }
}

// Mês (AAAA-MM) pedido para encerrar: vale a partir dele (ele já não conta). Não pode ser anterior ao início da conta.
export function validarMesDeEncerramento(v: unknown, conta: ContaAPagar): Resultado<string> {
  if (!mesValido(v)) return falha('Escolha o mês.')
  if (v <= conta.inicio) return falha('Esse mês é o primeiro da conta. Para tirá-la por completo, exclua a conta.')
  return { ok: true, valor: deslocarMes(v, -1) }
}

// Quantos meses à frente dá para ajustar o valor (o mesmo limite da lista de contas).
export const MESES_A_FRENTE_DO_VALOR = 12

export type MudancaDoValorDoMes = { acao: 'gravar'; valor: number } | { acao: 'apagar' }

// "Valor deste mês": só para conta mensal ou anual, num mês em que ela vence, ainda não paga e até 12 meses à frente.
// Valor igual ao estimado da conta = voltar ao estimado (apaga o ajuste em vez de gravar um igual).
export function validarValorDoMes(conta: ContaAPagar, competencia: unknown, valor: unknown, e: { paga: boolean; hoje: string }): Resultado<MudancaDoValorDoMes> {
  if (!mesValido(competencia)) return falha('Mês inválido.')
  if (conta.recorrencia === 'avulsa') return falha('Conta avulsa tem um mês só. Mude o valor em Editar conta.')
  if (!ocorreEm(conta, competencia)) return falha('Essa conta não vence nesse mês.')
  if (competencia > deslocarMes(e.hoje.slice(0, 7), MESES_A_FRENTE_DO_VALOR)) return falha('Esse mês está longe demais. Ajuste quando estiver mais perto.')
  if (e.paga) return falha('Esta conta já está paga neste mês. O valor que vale é o do pagamento.')
  const v = validarValor(valor)
  if (!v.ok) return v
  return v.valor === conta.valorEstimado ? { ok: true, valor: { acao: 'apagar' } } : { ok: true, valor: { acao: 'gravar', valor: v.valor } }
}

export function validarDiaDoPagamento(v: unknown, hoje: string): Resultado<string> {
  return validarDataLancamento(v === undefined || v === null || v === '' ? hoje : v, hoje)
}

// O texto da situação na linha da lista ("Venceu 02/12", "Vence em 2 dias", "Paga em 10/12").
export function rotuloDaSituacao(l: { situacao: SituacaoConta; vencimento: string; pagamento: { pagoEm?: string; valorReal?: number } | null }, hoje: string): string {
  switch (l.situacao) {
    case 'paga':
      return l.pagamento?.pagoEm ? `Paga em ${diaMes(l.pagamento.pagoEm)}` : 'Paga'
    case 'atrasada':
      return `Venceu ${diaMes(l.vencimento)}`
    case 'no_cartao':
      return `No cartão · dia ${diaMes(l.vencimento)}`
    case 'hoje':
      return 'Vence hoje'
    case 'em_breve': {
      const n = dias(l.vencimento, hoje)
      return `Vence em ${n} ${n === 1 ? 'dia' : 'dias'}`
    }
    default:
      return `Vence ${diaMes(l.vencimento)}`
  }
}

export type AvisosContas = {
  pendentes: number // atrasadas, que vencem hoje ou em até 3 dias (o que pede atenção)
  atrasadas: number
  falta: number // o que ainda falta pagar neste mês e o que ficou atrasado de antes, pelo estimado
  temContas: boolean
}

// O que a aba Pagar e a tela inicial mostram como aviso. Só as contas cadastradas (a fatura do cartão já tem o ponto na aba Cartão).
// Olha o mês de hoje, o seguinte (para "vence em breve" na virada do mês) e as atrasadas dos meses anteriores.
export function avisosDeContas(contas: ContaAPagar[], pagamentos: PagamentoConta[], hoje: string): AvisosContas {
  const mes = hoje.slice(0, 7)
  const doMes = ocorrenciasDoMes(contas, pagamentos, mes, hoje)
  const antes = atrasadasAntes(contas, pagamentos, mes, hoje)
  const proximas = ocorrenciasDoMes(contas, pagamentos, deslocarMes(mes, 1), hoje).filter((o) => o.situacao === 'em_breve')
  const atencao = [...antes, ...doMes, ...proximas].filter((o) => o.situacao === 'atrasada' || o.situacao === 'hoje' || o.situacao === 'em_breve')
  return {
    pendentes: atencao.length,
    atrasadas: atencao.filter((o) => o.situacao === 'atrasada').length,
    falta: resumirContas([...antes, ...doMes]).falta,
    temContas: contas.length > 0,
  }
}
