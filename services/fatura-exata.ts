import { classificar } from '@/lib/financas/classificar'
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

// Só compras do cartão (gasto ou estorno) podem trocar de fatura.
export function colocarCompraNaFatura(repo: FaturaExataRepo, e: { transacaoId: unknown; mes: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Compra não encontrada.' }
    if (!mesValido(e.mes)) return { ok: false, erro: 'Escolha um mês válido.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const t = await repo.transacao(e.transacaoId)
    if (!t) return { ok: false, erro: 'Compra não encontrada.' }
    const natureza = classificar({ id: e.transacaoId, descricao: t.descricao, valor: t.valor, tipo: t.valor > 0 ? 'DEBIT' : 'CREDIT', data: t.dataISO, categoria: t.categoria, contaTipo: t.contaTipo, manual: t.manual }).natureza
    if (t.contaTipo !== 'CREDIT' || (natureza !== 'gasto' && natureza !== 'estorno')) return { ok: false, erro: 'Só compras do cartão podem mudar de fatura.' }
    await repo.gravarCompra(casaId, e.transacaoId, e.mes)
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
