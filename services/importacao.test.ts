import { describe, expect, it, vi } from 'vitest'
import { confirmarImportacao, desfazerImportacao, listarImportacoes, previaImportacao, type ImportacaoRepo } from './importacao'

const CONTA = '11111111-1111-4111-8111-111111111111'
const LOTE = '33333333-3333-4333-8333-333333333333'
const CONTA_CSV = [
  'Data,Valor,Identificador,Descrição',
  '05/08/2026,3000.00,id-2,Transferência recebida pelo Pix - CELIO ROBERTO - •••.123.456-•• - SANTANDER',
  '06/08/2026,2000.00,id-3,Transferência recebida pelo Pix - CELIO ROBERTO - •••.123.456-•• - ITAU',
  '07/08/2026,-80.00,id-4,Compra no débito - Padaria Sol',
].join('\n')
const CARTAO_CSV = ['date,title,amount', '2026-10-02,Mercado Boa,"120,50"', '2026-10-05,Estorno Loja,"-20,00"'].join('\n')

function repoFalso(sobre: Partial<ImportacaoRepo> = {}): ImportacaoRepo {
  return {
    obterCasaId: vi.fn().mockResolvedValue('casa-1'),
    conta: vi.fn().mockResolvedValue({ tipo: 'BANK', nome: 'Nubank', manual: false }),
    existentes: vi.fn().mockResolvedValue([]),
    gravarLote: vi.fn().mockImplementation(async (_c, _k, _a, linhas) => ({ loteId: LOTE, ids: linhas.map((_: unknown, i: number) => `t${i}`) })),
    marcarRendas: vi.fn().mockResolvedValue(undefined),
    lotes: vi.fn().mockResolvedValue([]),
    loteVisivel: vi.fn().mockResolvedValue(true),
    apagarLote: vi.fn().mockResolvedValue(undefined),
    ...sobre,
  }
}
const arquivos = [{ nome: 'ago.csv', texto: CONTA_CSV }]

describe('previaImportacao', () => {
  it('devolve a prévia sem gravar nada', async () => {
    const repo = repoFalso()
    const r = await previaImportacao(repo, { contaId: CONTA, arquivos })
    expect(r).toMatchObject({ ok: true, dados: { contaNome: 'Nubank', contaTipo: 'BANK' } })
    expect(repo.gravarLote).not.toHaveBeenCalled()
  })
  it('recusa sem acesso à casa, conta manual/inexistente, id ruim e lista vazia', async () => {
    expect(await previaImportacao(repoFalso({ obterCasaId: vi.fn().mockResolvedValue(null) }), { contaId: CONTA, arquivos })).toMatchObject({ ok: false })
    expect(await previaImportacao(repoFalso({ conta: vi.fn().mockResolvedValue({ tipo: 'BANK', nome: 'Carteira', manual: true }) }), { contaId: CONTA, arquivos })).toMatchObject({ ok: false })
    expect(await previaImportacao(repoFalso({ conta: vi.fn().mockResolvedValue(null) }), { contaId: CONTA, arquivos })).toMatchObject({ ok: false })
    expect(await previaImportacao(repoFalso(), { contaId: 'x', arquivos })).toMatchObject({ ok: false })
    expect(await previaImportacao(repoFalso(), { contaId: CONTA, arquivos: [] })).toMatchObject({ ok: false })
  })
  it('recusa arquivo grande demais', async () => {
    const grande = [{ nome: 'g.csv', texto: 'a'.repeat(2_000_001) }]
    expect(await previaImportacao(repoFalso(), { contaId: CONTA, arquivos: grande })).toMatchObject({ ok: false, erro: expect.stringMatching(/grande/) })
  })
  it('erro do banco vira mensagem simples', async () => {
    const repo = repoFalso({ existentes: vi.fn().mockRejectedValue(new Error('boom')) })
    expect(await previaImportacao(repo, { contaId: CONTA, arquivos })).toMatchObject({ ok: false, erro: expect.stringMatching(/Não foi possível/) })
  })
})

describe('confirmarImportacao', () => {
  it('conta: grava o lote com sinais, categoria, data ao meio-dia e marca as duas rendas', async () => {
    const repo = repoFalso()
    const r = await confirmarImportacao(repo, { contaId: CONTA, arquivos })
    expect(r).toEqual({ ok: true, dados: [{ arquivo: 'ago.csv', gravadas: 3 }] })
    const linhas = vi.mocked(repo.gravarLote).mock.calls[0][3]
    expect(linhas.map((l) => l.tipo)).toEqual(['CREDIT', 'CREDIT', 'DEBIT'])
    expect(linhas[2]).toMatchObject({ valor: -80, categoria: 'Eating out', dataISO: '2026-08-07T12:00:00-03:00', faturaMes: null })
    expect(repo.marcarRendas).toHaveBeenCalledWith('casa-1', ['t0', 't1'])
  })
  it('cartão: compra é DEBIT, estorno é CREDIT e o mês da fatura vai em cada linha', async () => {
    const repo = repoFalso({ conta: vi.fn().mockResolvedValue({ tipo: 'CREDIT', nome: 'Cartão Nubank', manual: false }) })
    const r = await confirmarImportacao(repo, { contaId: CONTA, arquivos: [{ nome: 'Nubank_2026-11-07.csv', texto: CARTAO_CSV }] })
    expect(r.ok).toBe(true)
    const linhas = vi.mocked(repo.gravarLote).mock.calls[0][3]
    expect(linhas.map((l) => [l.tipo, l.faturaMes])).toEqual([['DEBIT', '2026-11'], ['CREDIT', '2026-11']])
    expect(repo.marcarRendas).not.toHaveBeenCalled()
  })
  it('cartão: o mês corrigido na prévia vale; sem mês válido, recusa antes de gravar', async () => {
    const cartao = repoFalso({ conta: vi.fn().mockResolvedValue({ tipo: 'CREDIT', nome: 'Cartão', manual: false }) })
    const sem = [{ nome: 'fatura.csv', texto: CARTAO_CSV }]
    expect(await confirmarImportacao(cartao, { contaId: CONTA, arquivos: sem })).toMatchObject({ ok: false, erro: expect.stringMatching(/mês da fatura/) })
    expect(cartao.gravarLote).not.toHaveBeenCalled()
    expect(await confirmarImportacao(cartao, { contaId: CONTA, arquivos: sem, mesesFatura: { 'fatura.csv': '2026-13' } })).toMatchObject({ ok: false })
    expect(await confirmarImportacao(cartao, { contaId: CONTA, arquivos: sem, mesesFatura: { 'fatura.csv': '2026-12' } })).toMatchObject({ ok: true })
    expect(vi.mocked(cartao.gravarLote).mock.calls[0][3][0].faturaMes).toBe('2026-12')
  })
  it('não grava nada se algum arquivo tem erro', async () => {
    const repo = repoFalso()
    const r = await confirmarImportacao(repo, { contaId: CONTA, arquivos: [...arquivos, { nome: 'x.txt', texto: 'oi' }] })
    expect(r).toMatchObject({ ok: false, erro: expect.stringContaining('x.txt') })
    expect(repo.gravarLote).not.toHaveBeenCalled()
  })
  it('tudo já existente: avisa e não grava', async () => {
    const repo = repoFalso({
      existentes: vi.fn().mockResolvedValue([
        { data: '2026-08-05', valor: 3000, idExterno: 'id-2' },
        { data: '2026-08-06', valor: 2000, idExterno: 'id-3' },
        { data: '2026-08-07', valor: -80, idExterno: 'id-4' },
      ]),
    })
    expect(await confirmarImportacao(repo, { contaId: CONTA, arquivos })).toMatchObject({ ok: false, erro: expect.stringMatching(/nada novo/i) })
    expect(repo.gravarLote).not.toHaveBeenCalled()
  })
  it('sem acesso à casa não grava', async () => {
    const repo = repoFalso({ obterCasaId: vi.fn().mockResolvedValue(null) })
    expect(await confirmarImportacao(repo, { contaId: CONTA, arquivos })).toMatchObject({ ok: false })
    expect(repo.gravarLote).not.toHaveBeenCalled()
  })
})

describe('listar e desfazer', () => {
  it('lista os lotes', async () => {
    const lote = { id: LOTE, arquivo: 'ago.csv', quantidade: 3, criadaEm: '2026-11-30T12:00:00Z', contaNome: 'Nubank' }
    expect(await listarImportacoes(repoFalso({ lotes: vi.fn().mockResolvedValue([lote]) }))).toEqual({ ok: true, dados: [lote] })
  })
  it('desfaz um lote que a pessoa enxerga', async () => {
    const repo = repoFalso()
    expect(await desfazerImportacao(repo, LOTE)).toEqual({ ok: true, dados: null })
    expect(repo.apagarLote).toHaveBeenCalledWith(LOTE)
  })
  it('recusa id ruim, lote de outra casa e falta de acesso', async () => {
    const repo = repoFalso({ loteVisivel: vi.fn().mockResolvedValue(false) })
    expect(await desfazerImportacao(repo, 'x')).toMatchObject({ ok: false })
    expect(await desfazerImportacao(repo, LOTE)).toMatchObject({ ok: false })
    expect(repo.apagarLote).not.toHaveBeenCalled()
    expect(await desfazerImportacao(repoFalso({ obterCasaId: vi.fn().mockResolvedValue(null) }), LOTE)).toMatchObject({ ok: false })
  })
})
