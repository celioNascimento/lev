import { describe, expect, it, vi } from 'vitest'
import { desmarcarRenda, escolherMesFatura, marcarRenda, type CaixaRepo } from './caixa'

const ID = '11111111-1111-4111-8111-111111111111'
type Dados = { descricao: string; valor: number; dataISO: string; categoria: string | null; contaTipo: 'BANK' | 'CREDIT'; manual: boolean }
const base: Dados = { descricao: 'Transferência Recebida|CELIO', valor: 2969.23, dataISO: '2026-10-30T12:00:00-03:00', categoria: 'Same person transfer', contaTipo: 'BANK', manual: false }
type Falso = { [K in keyof CaixaRepo]: ReturnType<typeof vi.fn> }

function repo(t: Partial<Dados> | null = {}, casa: string | null = 'casa'): CaixaRepo & Falso {
  return {
    obterCasaId: vi.fn(async () => casa),
    transacao: vi.fn(async () => (t === null ? null : { ...base, ...t })),
    gravarRenda: vi.fn(async () => {}),
    apagarRenda: vi.fn(async () => {}),
    gravarMesFatura: vi.fn(async () => {}),
    cartaoExiste: vi.fn(async () => true),
  } as never
}

describe('marcarRenda', () => {
  it('grava a renda de uma entrada do banco', async () => {
    const r = repo()
    expect(await marcarRenda(r, { transacaoId: ID })).toEqual({ ok: true })
    expect(r.gravarRenda).toHaveBeenCalledWith('casa', ID)
  })
  it('recusa id inválido, sem acesso, saída, cartão e lançamento manual', async () => {
    expect((await marcarRenda(repo(), { transacaoId: 'x' })).ok).toBe(false)
    expect((await marcarRenda(repo({}, null), { transacaoId: ID })).ok).toBe(false)
    for (const t of [{ valor: -5 }, { contaTipo: 'CREDIT' as const }, { manual: true }]) {
      const r = repo(t)
      expect((await marcarRenda(r, { transacaoId: ID })).ok).toBe(false)
      expect(r.gravarRenda).not.toHaveBeenCalled()
    }
    expect((await marcarRenda(repo(null), { transacaoId: ID })).ok).toBe(false)
  })
  it('falha do banco vira mensagem em português, sem vazar detalhe', async () => {
    const r = repo()
    r.gravarRenda.mockRejectedValue(new Error('segredo'))
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await marcarRenda(r, { transacaoId: ID })
    spy.mockRestore()
    expect(res).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
  })
})

describe('desmarcarRenda', () => {
  it('apaga a marca', async () => {
    const r = repo()
    expect(await desmarcarRenda(r, { transacaoId: ID })).toEqual({ ok: true })
    expect(r.apagarRenda).toHaveBeenCalledWith(ID)
  })
  it('exige acesso', async () => {
    expect((await desmarcarRenda(repo({}, null), { transacaoId: ID })).ok).toBe(false)
  })
})

describe('escolherMesFatura', () => {
  const pagamento = { descricao: 'Pagamento de fatura', valor: -2587.67, categoria: 'Transfers', dataISO: '2026-10-31T12:00:00-03:00' }
  it('aceita o mês do pagamento e o seguinte', async () => {
    for (const mes of ['2026-10', '2026-11']) {
      const r = repo(pagamento)
      expect(await escolherMesFatura(r, { transacaoId: ID, mes })).toEqual({ ok: true })
      expect(r.gravarMesFatura).toHaveBeenCalledWith('casa', ID, mes, null)
    }
  })
  it('recusa outro mês, lixo e o que não é pagamento de fatura', async () => {
    const r = repo(pagamento)
    for (const mes of ['2026-09', '2026-12', 'outubro', null, 5]) expect((await escolherMesFatura(r, { transacaoId: ID, mes })).ok).toBe(false)
    expect(r.gravarMesFatura).not.toHaveBeenCalled()
    const compra = repo({ descricao: 'Mercado', valor: -50, categoria: 'Shopping' })
    expect((await escolherMesFatura(compra, { transacaoId: ID, mes: '2026-10' })).ok).toBe(false)
  })
  it('guarda qual cartão foi pago, só se o cartão existir', async () => {
    const CARTAO = '22222222-2222-4222-8222-222222222222'
    const r = repo(pagamento)
    expect(await escolherMesFatura(r, { transacaoId: ID, mes: '2026-10', cartaoId: CARTAO })).toEqual({ ok: true })
    expect(r.gravarMesFatura).toHaveBeenCalledWith('casa', ID, '2026-10', CARTAO)
    const sem = repo(pagamento)
    sem.cartaoExiste.mockResolvedValue(false)
    expect((await escolherMesFatura(sem, { transacaoId: ID, mes: '2026-10', cartaoId: CARTAO })).ok).toBe(false)
    expect((await escolherMesFatura(r, { transacaoId: ID, mes: '2026-10', cartaoId: 'xx' })).ok).toBe(false)
  })
})
