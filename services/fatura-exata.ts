import { classificar } from '@/lib/financas/classificar'
import { deslocarMes } from '@/lib/financas/periodo'
import { validarDataOpcional, validarTotalFatura } from '@/lib/financas/validar'
import type { RespostaAcao } from './personalizacao'

// Fatura exata: o total digitado do app, por mês de vencimento, e a escolha da fatura de cada compra.
// Nada aqui altera as compras do banco; só grava o que a pessoa digitou ou escolheu.

export type FaturaExataRepo = {
  obterCasaId(): Promise<string | null>
  // Conta visível para a pessoa (RLS): só interessa se é cartão.
  conta(id: string): Promise<{ tipo: 'BANK' | 'CREDIT'; manual: boolean } | null>
  transacao(id: string): Promise<{ descricao: string; valor: number; dataISO: string; categoria: string | null; contaTipo: 'BANK' | 'CREDIT'; manual: boolean } | null>
  gravarFatura(casaId: string, d: { contaId: string; mes: string; total: number; fechamento: string | null; vencimento: string | null }): Promise<void>
  apagarFatura(contaId: string, mes: string): Promise<void>
  gravarPaga(casaId: string, d: { contaId: string; mes: string; pagoEm: string }): Promise<void>
  apagarPaga(contaId: string, mes: string): Promise<void>
  gravarCompra(casaId: string, transacaoId: string, mes: string): Promise<void>
  apagarCompra(transacaoId: string): Promise<void>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const idValido = (v: unknown): v is string => typeof v === 'string' && ID.test(v)
const mesValido = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    console.error('falha ao salvar a fatura:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

export function salvarFaturaMes(repo: FaturaExataRepo, e: { contaId: unknown; mes: unknown; total: unknown; fechamento?: unknown; vencimento?: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.contaId)) return { ok: false, erro: 'Cartão não encontrado.' }
    if (!mesValido(e.mes)) return { ok: false, erro: 'Escolha um mês válido.' }
    const total = validarTotalFatura(e.total)
    if (!total.ok) return total
    const fechamento = validarDataOpcional(e.fechamento, 'o fechamento')
    if (!fechamento.ok) return fechamento
    const vencimento = validarDataOpcional(e.vencimento, 'o vencimento')
    if (!vencimento.ok) return vencimento
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const conta = await repo.conta(e.contaId)
    if (!conta || conta.tipo !== 'CREDIT') return { ok: false, erro: 'Cartão não encontrado.' }
    await repo.gravarFatura(casaId, { contaId: e.contaId, mes: e.mes, total: total.valor, fechamento: fechamento.valor, vencimento: vencimento.valor })
    return { ok: true }
  })
}

export function apagarFaturaMes(repo: FaturaExataRepo, e: { contaId: unknown; mes: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.contaId) || !mesValido(e.mes)) return { ok: false, erro: 'Fatura não encontrada.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    await repo.apagarFatura(e.contaId, e.mes)
    return { ok: true }
  })
}

// Só compras do cartão (gasto ou estorno) podem trocar de fatura. Devolve o erro, ou null se a compra serve.
async function erroDaCompra(repo: FaturaExataRepo, transacaoId: string): Promise<RespostaAcao | null> {
  const t = await repo.transacao(transacaoId)
  if (!t) return { ok: false, erro: 'Compra não encontrada.' }
  const natureza = classificar({ id: transacaoId, descricao: t.descricao, valor: t.valor, tipo: t.valor > 0 ? 'DEBIT' : 'CREDIT', data: t.dataISO, categoria: t.categoria, contaTipo: t.contaTipo, manual: t.manual }).natureza
  if (t.contaTipo !== 'CREDIT' || (natureza !== 'gasto' && natureza !== 'estorno')) return { ok: false, erro: 'Só compras do cartão podem mudar de fatura.' }
  return null
}

export function colocarCompraNaFatura(repo: FaturaExataRepo, e: { transacaoId: unknown; mes: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Compra não encontrada.' }
    if (!mesValido(e.mes)) return { ok: false, erro: 'Escolha um mês válido.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const erro = await erroDaCompra(repo, e.transacaoId)
    if (erro) return erro
    await repo.gravarCompra(casaId, e.transacaoId, e.mes)
    return { ok: true }
  })
}

// mes = null: a compra volta ao padrão (apaga a escolha da pessoa).
export type TrocaCompra = { transacaoId: string; mes: string | null }
export const MAX_TROCAS = 40

function lerTrocas(entrada: unknown, mes: string): { ok: true; trocas: TrocaCompra[] } | { ok: false; erro: string } {
  if (!Array.isArray(entrada) || entrada.length > MAX_TROCAS) return { ok: false, erro: 'Não foi possível ler as compras escolhidas.' }
  const permitidos = [mes, deslocarMes(mes, 1)] // esta fatura ou a seguinte, as duas escolhas da conferência
  const vistos = new Set<string>()
  const trocas: TrocaCompra[] = []
  for (const x of entrada) {
    const o = (typeof x === 'object' && x !== null ? x : {}) as { transacaoId?: unknown; mes?: unknown }
    if (!idValido(o.transacaoId)) return { ok: false, erro: 'Compra não encontrada.' }
    if (vistos.has(o.transacaoId)) return { ok: false, erro: 'Uma compra apareceu duas vezes. Recarregue a tela e tente de novo.' }
    vistos.add(o.transacaoId)
    if (o.mes !== null && !(mesValido(o.mes) && permitidos.includes(o.mes))) return { ok: false, erro: 'Escolha esta fatura ou a seguinte para cada compra.' }
    trocas.push({ transacaoId: o.transacaoId, mes: o.mes })
  }
  return { ok: true, trocas }
}

// Confirma a fatura que fechou: grava as compras trocadas de fatura e, por último, o total do app e o dia em
// que fechou. Tudo é conferido ANTES de gravar. Se uma gravação falhar no meio, o total não é gravado (a
// fatura continua "para confirmar") e repetir é seguro: cada troca é um upsert/delete por compra.
export function confirmarFatura(repo: FaturaExataRepo, e: { contaId: unknown; mes: unknown; total: unknown; fechamento: unknown; trocas: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.contaId)) return { ok: false, erro: 'Cartão não encontrado.' }
    if (!mesValido(e.mes)) return { ok: false, erro: 'Escolha um mês válido.' }
    const total = validarTotalFatura(e.total)
    if (!total.ok) return total
    const fechamento = validarDataOpcional(e.fechamento, 'o fechamento')
    if (!fechamento.ok) return fechamento
    if (fechamento.valor === null) return { ok: false, erro: 'Informe o dia em que a fatura fechou.' }
    const lidas = lerTrocas(e.trocas, e.mes)
    if (!lidas.ok) return lidas
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const conta = await repo.conta(e.contaId)
    if (!conta || conta.tipo !== 'CREDIT') return { ok: false, erro: 'Cartão não encontrado.' }
    for (const erro of await Promise.all(lidas.trocas.map((t) => erroDaCompra(repo, t.transacaoId)))) if (erro) return erro
    for (const t of lidas.trocas) {
      if (t.mes === null) await repo.apagarCompra(t.transacaoId)
      else await repo.gravarCompra(casaId, t.transacaoId, t.mes)
    }
    await repo.gravarFatura(casaId, { contaId: e.contaId, mes: e.mes, total: total.valor, fechamento: fechamento.valor, vencimento: null })
    return { ok: true }
  })
}

export function voltarCompraAoPadrao(repo: FaturaExataRepo, e: { transacaoId: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Compra não encontrada.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    await repo.apagarCompra(e.transacaoId)
    return { ok: true }
  })
}

// Fatura paga fora da conta conectada: marca o mês do cartão como pago, no dia informado. Não cria saída na conta.
export function marcarFaturaPaga(repo: FaturaExataRepo, e: { contaId: unknown; mes: unknown; pagoEm: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.contaId)) return { ok: false, erro: 'Cartão não encontrado.' }
    if (!mesValido(e.mes)) return { ok: false, erro: 'Escolha um mês válido.' }
    const pagoEm = validarDataOpcional(e.pagoEm, 'o pagamento')
    if (!pagoEm.ok) return pagoEm
    if (pagoEm.valor === null) return { ok: false, erro: 'Escolha o dia do pagamento.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const conta = await repo.conta(e.contaId)
    if (!conta || conta.tipo !== 'CREDIT') return { ok: false, erro: 'Cartão não encontrado.' }
    await repo.gravarPaga(casaId, { contaId: e.contaId, mes: e.mes, pagoEm: pagoEm.valor })
    return { ok: true }
  })
}

export function desmarcarFaturaPaga(repo: FaturaExataRepo, e: { contaId: unknown; mes: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.contaId) || !mesValido(e.mes)) return { ok: false, erro: 'Fatura não encontrada.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    await repo.apagarPaga(e.contaId, e.mes)
    return { ok: true }
  })
}
