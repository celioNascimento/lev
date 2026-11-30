import { describe, expect, it, vi } from 'vitest'
import { apagarFaturaMes, colocarCompraNaFatura, confirmarFatura, desmarcarFaturaPaga, marcarFaturaPaga, salvarFaturaMes, voltarCompraAoPadrao, MAX_TROCAS, type FaturaExataRepo } from './fatura-exata'

const ID = '11111111-1111-4111-8111-111111111111'
type Falso = { [K in keyof FaturaExataRepo]: ReturnType<typeof vi.fn> }
type Compra = { descricao: string; valor: number; dataISO: string; categoria: string | null; contaTipo: 'BANK' | 'CREDIT'; manual: boolean }
const compra: Compra = { descricao: 'Mercado', valor: 50, dataISO: '2026-11-20T12:00:00-03:00', categoria: 'Groceries', contaTipo: 'CREDIT', manual: false }

function repo(o: { casa?: string | null; conta?: { tipo: 'BANK' | 'CREDIT'; manual: boolean } | null; tx?: Partial<Compra> | null } = {}): FaturaExataRepo & Falso {
  const { casa = 'casa', conta = { tipo: 'CREDIT' as const, manual: false }, tx = {} } = o
  return {
    obterCasaId: vi.fn(async () => casa),
    conta: vi.fn(async () => conta),
    transacao: vi.fn(async () => (tx === null ? null : { ...compra, ...tx })),
    gravarFatura: vi.fn(async () => {}),
    apagarFatura: vi.fn(async () => {}),
    gravarPaga: vi.fn(async () => {}),
    apagarPaga: vi.fn(async () => {}),
    gravarCompra: vi.fn(async () => {}),
    apagarCompra: vi.fn(async () => {}),
  } as never
}

describe('salvarFaturaMes', () => {
  it('grava o total digitado, com datas opcionais', async () => {
    const r = repo()
    expect(await salvarFaturaMes(r, { contaId: ID, mes: '2026-12', total: '3.402,86', vencimento: '2026-12-07' })).toEqual({ ok: true })
    expect(r.gravarFatura).toHaveBeenCalledWith('casa', { contaId: ID, mes: '2026-12', total: 3402.86, fechamento: null, vencimento: '2026-12-07' })
  })
  it('aceita fatura zerada', async () => {
    const r = repo()
    expect((await salvarFaturaMes(r, { contaId: ID, mes: '2026-12', total: '0' })).ok).toBe(true)
    expect(r.gravarFatura).toHaveBeenCalledWith('casa', expect.objectContaining({ total: 0 }))
  })
  it('recusa total inválido ou negativo, mês ruim, data ruim, conta que não é cartão e sem acesso', async () => {
    for (const total of ['', 'abc', '-5', -1, null]) expect((await salvarFaturaMes(repo(), { contaId: ID, mes: '2026-12', total })).ok).toBe(false)
    expect((await salvarFaturaMes(repo(), { contaId: ID, mes: '2026-13', total: '10' })).ok).toBe(false)
    expect((await salvarFaturaMes(repo(), { contaId: ID, mes: '2026-12', total: '10', vencimento: '2026-02-31' })).ok).toBe(false)
    expect((await salvarFaturaMes(repo({ conta: { tipo: 'BANK', manual: false } }), { contaId: ID, mes: '2026-12', total: '10' })).ok).toBe(false)
    expect((await salvarFaturaMes(repo({ conta: null }), { contaId: ID, mes: '2026-12', total: '10' })).ok).toBe(false)
    expect((await salvarFaturaMes(repo({ casa: null }), { contaId: ID, mes: '2026-12', total: '10' })).ok).toBe(false)
    expect((await salvarFaturaMes(repo(), { contaId: 'x', mes: '2026-12', total: '10' })).ok).toBe(false)
  })
  it('falha do banco vira mensagem em português, sem vazar detalhe', async () => {
    const r = repo()
    r.gravarFatura.mockRejectedValue(new Error('segredo'))
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await salvarFaturaMes(r, { contaId: ID, mes: '2026-12', total: '10' })
    spy.mockRestore()
    expect(res).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
  })
})

describe('apagarFaturaMes', () => {
  it('apaga o total digitado e exige acesso', async () => {
    const r = repo()
    expect(await apagarFaturaMes(r, { contaId: ID, mes: '2026-12' })).toEqual({ ok: true })
    expect(r.apagarFatura).toHaveBeenCalledWith(ID, '2026-12')
    expect((await apagarFaturaMes(repo({ casa: null }), { contaId: ID, mes: '2026-12' })).ok).toBe(false)
  })
})

describe('colocarCompraNaFatura', () => {
  it('muda uma compra do cartão de fatura', async () => {
    const r = repo()
    expect(await colocarCompraNaFatura(r, { transacaoId: ID, mes: '2027-01' })).toEqual({ ok: true })
    expect(r.gravarCompra).toHaveBeenCalledWith('casa', ID, '2027-01')
  })
  it('aceita estorno; recusa conta do banco, pagamento de fatura, mês ruim e compra inexistente', async () => {
    expect((await colocarCompraNaFatura(repo({ tx: { valor: -20 } }), { transacaoId: ID, mes: '2027-01' })).ok).toBe(true)
    for (const tx of [{ contaTipo: 'BANK' as const }, { descricao: 'Pagamento recebido', valor: -500, categoria: 'Credit card payment' }]) {
      const r = repo({ tx })
      expect((await colocarCompraNaFatura(r, { transacaoId: ID, mes: '2027-01' })).ok).toBe(false)
      expect(r.gravarCompra).not.toHaveBeenCalled()
    }
    expect((await colocarCompraNaFatura(repo(), { transacaoId: ID, mes: 'janeiro' })).ok).toBe(false)
    expect((await colocarCompraNaFatura(repo({ tx: null }), { transacaoId: ID, mes: '2027-01' })).ok).toBe(false)
  })
})

describe('voltarCompraAoPadrao', () => {
  it('apaga a escolha', async () => {
    const r = repo()
    expect(await voltarCompraAoPadrao(r, { transacaoId: ID })).toEqual({ ok: true })
    expect(r.apagarCompra).toHaveBeenCalledWith(ID)
  })
})

describe('marcarFaturaPaga', () => {
  it('marca o mês do cartão como pago no dia informado', async () => {
    const r = repo()
    expect(await marcarFaturaPaga(r, { contaId: ID, mes: '2026-12', pagoEm: '2026-12-05' })).toEqual({ ok: true })
    expect(r.gravarPaga).toHaveBeenCalledWith('casa', { contaId: ID, mes: '2026-12', pagoEm: '2026-12-05' })
  })
  it('exige o dia, e recusa dia inexistente, mês ruim, conta que não é cartão e sem acesso', async () => {
    for (const pagoEm of ['', null, undefined, '2026-02-31', 'ontem']) expect((await marcarFaturaPaga(repo(), { contaId: ID, mes: '2026-12', pagoEm })).ok).toBe(false)
    expect((await marcarFaturaPaga(repo(), { contaId: ID, mes: '2026-13', pagoEm: '2026-12-05' })).ok).toBe(false)
    expect((await marcarFaturaPaga(repo({ conta: { tipo: 'BANK', manual: false } }), { contaId: ID, mes: '2026-12', pagoEm: '2026-12-05' })).ok).toBe(false)
    expect((await marcarFaturaPaga(repo({ conta: null }), { contaId: ID, mes: '2026-12', pagoEm: '2026-12-05' })).ok).toBe(false)
    expect((await marcarFaturaPaga(repo({ casa: null }), { contaId: ID, mes: '2026-12', pagoEm: '2026-12-05' })).ok).toBe(false)
    expect((await marcarFaturaPaga(repo(), { contaId: 'x', mes: '2026-12', pagoEm: '2026-12-05' })).ok).toBe(false)
  })
  it('falha do banco vira mensagem em português, sem vazar detalhe', async () => {
    const r = repo()
    r.gravarPaga.mockRejectedValue(new Error('segredo'))
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await marcarFaturaPaga(r, { contaId: ID, mes: '2026-12', pagoEm: '2026-12-05' })
    spy.mockRestore()
    expect(res).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
  })
})

describe('desmarcarFaturaPaga', () => {
  it('desfaz a marca e exige acesso', async () => {
    const r = repo()
    expect(await desmarcarFaturaPaga(r, { contaId: ID, mes: '2026-12' })).toEqual({ ok: true })
    expect(r.apagarPaga).toHaveBeenCalledWith(ID, '2026-12')
    expect((await desmarcarFaturaPaga(repo({ casa: null }), { contaId: ID, mes: '2026-12' })).ok).toBe(false)
    expect((await desmarcarFaturaPaga(repo(), { contaId: 'x', mes: '2026-12' })).ok).toBe(false)
  })
})

describe('confirmarFatura', () => {
  const ID2 = '22222222-2222-4222-8222-222222222222'
  const ID3 = '33333333-3333-4333-8333-333333333333'
  const pedido = (o: Record<string, unknown> = {}) => ({ contaId: ID, mes: '2026-12', total: '3.402,86', fechamento: '2026-11-30', trocas: [] as unknown, ...o })

  it('sem trocas, grava só o total e o dia do fechamento', async () => {
    const r = repo()
    expect(await confirmarFatura(r, pedido())).toEqual({ ok: true })
    expect(r.gravarFatura).toHaveBeenCalledWith('casa', { contaId: ID, mes: '2026-12', total: 3402.86, fechamento: '2026-11-30', vencimento: null })
    expect(r.gravarCompra).not.toHaveBeenCalled()
    expect(r.apagarCompra).not.toHaveBeenCalled()
  })
  it('grava as trocas (escolha e "voltar ao padrão") e só depois o total', async () => {
    const r = repo()
    const trocas = [{ transacaoId: ID2, mes: '2027-01' }, { transacaoId: ID3, mes: null }]
    expect(await confirmarFatura(r, pedido({ trocas }))).toEqual({ ok: true })
    expect(r.gravarCompra).toHaveBeenCalledWith('casa', ID2, '2027-01')
    expect(r.apagarCompra).toHaveBeenCalledWith(ID3)
    const ordem = (f: ReturnType<typeof vi.fn>) => f.mock.invocationCallOrder[0]
    expect(ordem(r.gravarFatura)).toBeGreaterThan(ordem(r.gravarCompra))
    expect(ordem(r.gravarFatura)).toBeGreaterThan(ordem(r.apagarCompra))
  })
  it('aceita só esta fatura ou a seguinte para cada compra', async () => {
    for (const mes of ['2026-11', '2027-02', '2026-13', 'x', undefined]) {
      const r = repo()
      expect((await confirmarFatura(r, pedido({ trocas: [{ transacaoId: ID2, mes }] }))).ok).toBe(false)
      expect(r.gravarFatura).not.toHaveBeenCalled()
    }
    expect((await confirmarFatura(repo(), pedido({ trocas: [{ transacaoId: ID2, mes: '2026-12' }] }))).ok).toBe(true)
  })
  it('exige o total e o dia do fechamento', async () => {
    for (const total of ['', 'abc', '-5', null]) expect((await confirmarFatura(repo(), pedido({ total }))).ok).toBe(false)
    for (const fechamento of ['', null, undefined, '2026-02-31', 'ontem']) expect((await confirmarFatura(repo(), pedido({ fechamento }))).ok).toBe(false)
  })
  it('recusa pedido malformado: cartão, mês, lista de trocas, id repetido ou lista grande demais', async () => {
    expect((await confirmarFatura(repo(), pedido({ contaId: 'x' }))).ok).toBe(false)
    expect((await confirmarFatura(repo(), pedido({ mes: '2026-13' }))).ok).toBe(false)
    expect((await confirmarFatura(repo(), pedido({ trocas: 'tudo' }))).ok).toBe(false)
    expect((await confirmarFatura(repo(), pedido({ trocas: [null] }))).ok).toBe(false)
    expect((await confirmarFatura(repo(), pedido({ trocas: [{ transacaoId: 'x', mes: '2026-12' }] }))).ok).toBe(false)
    expect((await confirmarFatura(repo(), pedido({ trocas: [{ transacaoId: ID2, mes: '2026-12' }, { transacaoId: ID2, mes: '2027-01' }] }))).ok).toBe(false)
    const muitas = Array.from({ length: MAX_TROCAS + 1 }, (_, i) => ({ transacaoId: `${String(i).padStart(8, '0')}-1111-4111-8111-111111111111`, mes: '2026-12' }))
    expect((await confirmarFatura(repo(), pedido({ trocas: muitas }))).ok).toBe(false)
  })
  it('nada é gravado se alguma compra não puder trocar de fatura', async () => {
    const r = repo({ tx: { contaTipo: 'BANK' } })
    expect((await confirmarFatura(r, pedido({ trocas: [{ transacaoId: ID2, mes: '2026-12' }] }))).ok).toBe(false)
    const sem = repo({ tx: null })
    expect((await confirmarFatura(sem, pedido({ trocas: [{ transacaoId: ID2, mes: null }] }))).ok).toBe(false)
    for (const x of [r, sem]) {
      expect(x.gravarCompra).not.toHaveBeenCalled()
      expect(x.apagarCompra).not.toHaveBeenCalled()
      expect(x.gravarFatura).not.toHaveBeenCalled()
    }
  })
  it('recusa quem não tem acesso e conta que não é cartão', async () => {
    expect((await confirmarFatura(repo({ casa: null }), pedido())).ok).toBe(false)
    expect((await confirmarFatura(repo({ conta: null }), pedido())).ok).toBe(false)
    expect((await confirmarFatura(repo({ conta: { tipo: 'BANK', manual: false } }), pedido())).ok).toBe(false)
  })
  it('se uma troca falhar no meio, o total não é gravado e a mensagem não vaza detalhe', async () => {
    const r = repo()
    r.gravarCompra.mockRejectedValue(new Error('segredo'))
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await confirmarFatura(r, pedido({ trocas: [{ transacaoId: ID2, mes: '2027-01' }] }))
    spy.mockRestore()
    expect(res).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
    expect(r.gravarFatura).not.toHaveBeenCalled()
  })
})
