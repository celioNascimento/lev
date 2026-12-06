import { classificar } from '@/lib/financas/classificar'
import { opcoesDoMes } from '@/lib/financas/caixa'
import { mesLocal } from '@/lib/financas/classificar'
import { mesDoGastoValido } from '@/lib/financas/mes-do-gasto'
import type { RespostaAcao } from './personalizacao'

// Escolhas da pessoa sobre o caixa: marcar uma entrada como renda, dizer de que mês é um pagamento de fatura e de que mês é um gasto.
// Nada aqui altera a movimentação do banco; só grava a escolha.

export type CaixaRepo = {
  obterCasaId(): Promise<string | null>
  // Movimentação visível para a pessoa (RLS).
  transacao(id: string): Promise<{ descricao: string; valor: number; dataISO: string; categoria: string | null; contaTipo: 'BANK' | 'CREDIT'; manual: boolean } | null>
  gravarRenda(casaId: string, transacaoId: string): Promise<void>
  apagarRenda(transacaoId: string): Promise<void>
  gravarMesFatura(casaId: string, transacaoId: string, mes: string, contaId: string | null): Promise<void>
  // O cartão existe e é da casa (RLS)?
  cartaoExiste(id: string): Promise<boolean>
  gravarMesGasto(casaId: string, transacaoId: string, mes: string): Promise<void>
  apagarMesGasto(transacaoId: string): Promise<void>
  // O que impede de mover o gasto de mês, além do tipo dele: já é pagamento ou origem de uma conta a pagar, está dividido ou foi marcado como dinheiro da casa.
  bloqueioDoMesDoGasto(transacaoId: string): Promise<'conta' | 'divisao' | 'interna' | null>
}

const NAO_AUTORIZADO: RespostaAcao = { ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' }
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const idValido = (v: unknown): v is string => typeof v === 'string' && ID.test(v)

async function tentar(f: () => Promise<RespostaAcao>): Promise<RespostaAcao> {
  try {
    return await f()
  } catch (e) {
    console.error('falha ao salvar a escolha do caixa:', e instanceof Error ? e.message : 'erro desconhecido')
    return { ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' }
  }
}

// Só entradas de uma conta do banco, que veio do banco, podem ser marcadas como renda.
export function marcarRenda(repo: CaixaRepo, e: { transacaoId: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Movimentação não encontrada.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const t = await repo.transacao(e.transacaoId)
    if (!t) return { ok: false, erro: 'Movimentação não encontrada.' }
    if (t.contaTipo !== 'BANK' || t.manual) return { ok: false, erro: 'Só dá para marcar entradas que vieram do banco.' }
    if (t.valor <= 0) return { ok: false, erro: 'Renda é uma entrada na conta.' }
    await repo.gravarRenda(casaId, e.transacaoId)
    return { ok: true }
  })
}

export function desmarcarRenda(repo: CaixaRepo, e: { transacaoId: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Movimentação não encontrada.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    await repo.apagarRenda(e.transacaoId)
    return { ok: true }
  })
}

// "Conta paga em outubro ou novembro?": só vale o mês do dia do pagamento ou o seguinte.
export function escolherMesFatura(repo: CaixaRepo, e: { transacaoId: unknown; mes: unknown; cartaoId?: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Pagamento não encontrado.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const t = await repo.transacao(e.transacaoId)
    if (!t) return { ok: false, erro: 'Pagamento não encontrado.' }
    const bruta = { id: e.transacaoId, descricao: t.descricao, valor: t.valor, tipo: 'DEBIT' as const, data: t.dataISO, categoria: t.categoria, contaTipo: t.contaTipo, manual: t.manual }
    if (t.contaTipo !== 'BANK' || t.manual || classificar(bruta).natureza !== 'pagamento_fatura') return { ok: false, erro: 'Só dá para escolher o mês de um pagamento de fatura.' }
    if (typeof e.mes !== 'string' || !opcoesDoMes({ mesPago: mesLocal(t.dataISO) }).includes(e.mes)) return { ok: false, erro: 'Escolha o mês em que pagou ou o seguinte.' }
    let contaId: string | null = null
    if (e.cartaoId !== undefined && e.cartaoId !== null) {
      if (!idValido(e.cartaoId) || !(await repo.cartaoExiste(e.cartaoId))) return { ok: false, erro: 'Cartão não encontrado.' }
      contaId = e.cartaoId
    }
    await repo.gravarMesFatura(casaId, e.transacaoId, e.mes, contaId)
    return { ok: true }
  })
}

const AVISO_BLOQUEIO = {
  conta: 'Esse lançamento está ligado a uma conta a pagar. Desfaça a ligação antes de mudar o mês.',
  divisao: 'Esse lançamento está dividido em categorias. Desfaça a divisão antes de mudar o mês.',
  interna: 'Esse lançamento foi marcado como dinheiro da casa e não conta como gasto.',
} as const

// "Esse gasto é de outro mês": só saída de conta corrente que veio do banco; o mês fica perto do dia real (ver `opcoesDeMesDoGasto`).
export function escolherMesGasto(repo: CaixaRepo, e: { transacaoId: unknown; mes: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Movimentação não encontrada.' }
    const casaId = await repo.obterCasaId()
    if (!casaId) return NAO_AUTORIZADO
    const t = await repo.transacao(e.transacaoId)
    if (!t) return { ok: false, erro: 'Movimentação não encontrada.' }
    const bruta = { id: e.transacaoId, descricao: t.descricao, valor: t.valor, tipo: t.valor < 0 ? ('DEBIT' as const) : ('CREDIT' as const), data: t.dataISO, categoria: t.categoria, contaTipo: t.contaTipo, manual: t.manual }
    const c = classificar(bruta)
    if (t.contaTipo !== 'BANK' || t.manual || c.natureza !== 'gasto' || c.fluxo >= 0) return { ok: false, erro: 'Só dá para mudar o mês de uma saída da conta corrente que veio do banco.' }
    if (!mesDoGastoValido(t.dataISO, e.mes)) return { ok: false, erro: 'Escolha um mês perto do dia do gasto.' }
    const bloqueio = await repo.bloqueioDoMesDoGasto(e.transacaoId)
    if (bloqueio) return { ok: false, erro: AVISO_BLOQUEIO[bloqueio] }
    await repo.gravarMesGasto(casaId, e.transacaoId, e.mes)
    return { ok: true }
  })
}

export function desfazerMesGasto(repo: CaixaRepo, e: { transacaoId: unknown }): Promise<RespostaAcao> {
  return tentar(async () => {
    if (!idValido(e.transacaoId)) return { ok: false, erro: 'Movimentação não encontrada.' }
    if (!(await repo.obterCasaId())) return NAO_AUTORIZADO
    await repo.apagarMesGasto(e.transacaoId)
    return { ok: true }
  })
}
