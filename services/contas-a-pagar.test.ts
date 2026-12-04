import { describe, expect, it, vi } from 'vitest'
import { criarContaAPagar, desmarcarContaPaga, editarContaAPagar, encerrarContaAPagar, excluirContaAPagar, marcarContaPaga, type ContaDoBanco, type ContasAPagarRepo } from './contas-a-pagar'
import type { ManualRepo } from './manual'
import type { PagamentoConta } from '@/lib/financas/contas-a-pagar'

const ID = '11111111-1111-4111-8111-111111111111'
const LANC = '22222222-2222-4222-8222-222222222222'
const MANUAL = '33333333-3333-4333-8333-333333333333'

const luz: ContaDoBanco = { id: ID, casaId: 'casa-1', nome: 'Luz', grupo: 'Moradia', sub: 'Energia', recorrencia: 'mensal', dia: 10, mes: null, dataAvulsa: null, valorEstimado: 120, inicio: '2026-10', fim: null }

function repoFalso(sobre: Partial<ContasAPagarRepo> = {}): ContasAPagarRepo {
  return {
    obterCasaId: vi.fn().mockResolvedValue('casa-1'),
    conta: vi.fn().mockResolvedValue(luz),
    criar: vi.fn().mockResolvedValue(undefined),
    editar: vi.fn().mockResolvedValue(undefined),
    encerrar: vi.fn().mockResolvedValue(undefined),
    excluir: vi.fn().mockResolvedValue(undefined),
    pagamento: vi.fn().mockResolvedValue(null),
    salvarPagamento: vi.fn().mockResolvedValue(undefined),
    apagarPagamento: vi.fn().mockResolvedValue(undefined),
    contaDinheiro: vi.fn().mockResolvedValue(MANUAL),
    ...sobre,
  }
}

function manualFalso(sobre: Partial<ManualRepo> = {}): ManualRepo {
  return {
    obterCasaId: vi.fn().mockResolvedValue('casa-1'),
    conta: vi.fn(), criarConta: vi.fn(), contarLancamentos: vi.fn(), apagarConta: vi.fn(),
    lancamentoManual: vi.fn().mockResolvedValue({ contaTipo: 'BANK' }),
    criarLancamento: vi.fn().mockResolvedValue(LANC),
    atualizarLancamento: vi.fn(),
    apagarLancamento: vi.fn().mockResolvedValue(undefined),
    salvarRegraTransacao: vi.fn().mockResolvedValue(undefined),
    apagarRegraTransacao: vi.fn().mockResolvedValue(undefined),
    salvarNota: vi.fn(), removerNota: vi.fn(),
    ...sobre,
  } as ManualRepo
}

const HOJE = '2026-12-04'

describe('criarContaAPagar', () => {
  it('valida e grava na casa de quem está logado', async () => {
    const repo = repoFalso()
    const r = await criarContaAPagar(repo, { nome: 'Luz', grupo: 'Moradia', recorrencia: 'mensal', dia: 10, valorEstimado: '120' }, HOJE)
    expect(r).toEqual({ ok: true })
    expect(repo.criar).toHaveBeenCalledWith('casa-1', expect.objectContaining({ nome: 'Luz', dia: 10, inicio: '2026-12', valorEstimado: 120 }))
  })
  it('não grava com dado ruim nem sem acesso', async () => {
    const repo = repoFalso()
    expect(await criarContaAPagar(repo, { nome: 'Luz', grupo: '', recorrencia: 'mensal', dia: 10, valorEstimado: 1 }, HOJE)).toMatchObject({ ok: false })
    const sem = repoFalso({ obterCasaId: vi.fn().mockResolvedValue(null) })
    expect(await criarContaAPagar(sem, { nome: 'Luz', grupo: 'Moradia', recorrencia: 'mensal', dia: 10, valorEstimado: 1 }, HOJE)).toMatchObject({ ok: false })
    expect(repo.criar).not.toHaveBeenCalled()
    expect(sem.criar).not.toHaveBeenCalled()
  })
  it('transforma falha do banco em mensagem amigável', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const repo = repoFalso({ criar: vi.fn().mockRejectedValue(new Error('boom')) })
    const r = await criarContaAPagar(repo, { nome: 'Luz', grupo: 'Moradia', recorrencia: 'mensal', dia: 10, valorEstimado: 1 }, HOJE)
    expect(r).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
    erro.mockRestore()
  })
})

describe('marcarContaPaga', () => {
  it('pelo banco só marca: não cria gasto', async () => {
    const repo = repoFalso()
    const manual = manualFalso()
    const r = await marcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-12', valorReal: '118,40', forma: 'banco' }, HOJE)
    expect(r).toEqual({ ok: true })
    expect(manual.criarLancamento).not.toHaveBeenCalled()
    expect(repo.salvarPagamento).toHaveBeenCalledWith('casa-1', { contaId: ID, competencia: '2026-12', valorReal: 118.4, pagoEm: HOJE, forma: 'banco', transacaoId: null })
  })
  it('valor em branco vale o estimado', async () => {
    const repo = repoFalso()
    await marcarContaPaga(repo, manualFalso(), { contaId: ID, competencia: '2026-12', forma: 'banco' }, HOJE)
    expect(repo.salvarPagamento).toHaveBeenCalledWith('casa-1', expect.objectContaining({ valorReal: 120 }))
  })
  it('em dinheiro cria o gasto manual categorizado e liga ao pagamento', async () => {
    const repo = repoFalso()
    const manual = manualFalso()
    const r = await marcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-12', valorReal: 100, forma: 'dinheiro', pagoEm: '2026-12-03' }, HOJE)
    expect(r).toEqual({ ok: true })
    expect(repo.contaDinheiro).toHaveBeenCalledWith('casa-1', null)
    expect(manual.criarLancamento).toHaveBeenCalledWith('casa-1', { contaId: MANUAL, descricao: 'Luz', valor: -100, tipo: 'DEBIT', dataISO: '2026-12-03T12:00:00-03:00' })
    expect(manual.salvarRegraTransacao).toHaveBeenCalledWith('casa-1', LANC, 'Moradia', 'Energia')
    expect(repo.salvarPagamento).toHaveBeenCalledWith('casa-1', expect.objectContaining({ forma: 'dinheiro', transacaoId: LANC, pagoEm: '2026-12-03' }))
  })
  it('se gravar o pagamento falha, o gasto criado é desfeito', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const repo = repoFalso({ salvarPagamento: vi.fn().mockRejectedValue(new Error('boom')) })
    const manual = manualFalso()
    const r = await marcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-12', forma: 'dinheiro' }, HOJE)
    expect(r).toMatchObject({ ok: false })
    expect(manual.apagarLancamento).toHaveBeenCalledWith(LANC)
    erro.mockRestore()
  })
  it('recusa conta de outra casa, mês em que não vence, repetida, data futura e forma inválida', async () => {
    const manual = manualFalso()
    const outra = repoFalso({ conta: vi.fn().mockResolvedValue({ ...luz, casaId: 'outra' }) })
    expect(await marcarContaPaga(outra, manual, { contaId: ID, competencia: '2026-12', forma: 'banco' }, HOJE)).toMatchObject({ ok: false })
    const repo = repoFalso()
    expect(await marcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-09', forma: 'banco' }, HOJE)).toEqual({ ok: false, erro: 'Essa conta não vence nesse mês.' })
    const jaPaga: PagamentoConta = { contaId: ID, competencia: '2026-12', valorReal: 1, pagoEm: HOJE, forma: 'banco', transacaoId: null }
    const repetida = repoFalso({ pagamento: vi.fn().mockResolvedValue(jaPaga) })
    expect(await marcarContaPaga(repetida, manual, { contaId: ID, competencia: '2026-12', forma: 'banco' }, HOJE)).toMatchObject({ ok: false })
    expect(await marcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-12', forma: 'banco', pagoEm: '2026-12-30' }, HOJE)).toMatchObject({ ok: false })
    expect(await marcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-12', forma: 'pix' }, HOJE)).toMatchObject({ ok: false })
    expect(await marcarContaPaga(repo, manual, { contaId: 'x', competencia: '2026-12', forma: 'banco' }, HOJE)).toMatchObject({ ok: false })
    expect(repo.salvarPagamento).not.toHaveBeenCalled()
    expect(manual.criarLancamento).not.toHaveBeenCalled()
  })
})

describe('desmarcarContaPaga', () => {
  it('apaga a marca e o gasto manual que o Lev criou', async () => {
    const paga: PagamentoConta = { contaId: ID, competencia: '2026-12', valorReal: 100, pagoEm: HOJE, forma: 'dinheiro', transacaoId: LANC }
    const repo = repoFalso({ pagamento: vi.fn().mockResolvedValue(paga) })
    const manual = manualFalso()
    expect(await desmarcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-12' })).toEqual({ ok: true })
    expect(repo.apagarPagamento).toHaveBeenCalledWith(ID, '2026-12')
    expect(manual.apagarLancamento).toHaveBeenCalledWith(LANC)
  })
  it('pagamento pelo banco só tira a marca', async () => {
    const paga: PagamentoConta = { contaId: ID, competencia: '2026-12', valorReal: 100, pagoEm: HOJE, forma: 'banco', transacaoId: null }
    const repo = repoFalso({ pagamento: vi.fn().mockResolvedValue(paga) })
    const manual = manualFalso()
    await desmarcarContaPaga(repo, manual, { contaId: ID, competencia: '2026-12' })
    expect(repo.apagarPagamento).toHaveBeenCalled()
    expect(manual.apagarLancamento).not.toHaveBeenCalled()
  })
  it('sem marca, não faz nada e responde ok', async () => {
    const repo = repoFalso()
    expect(await desmarcarContaPaga(repo, manualFalso(), { contaId: ID, competencia: '2026-12' })).toEqual({ ok: true })
    expect(repo.apagarPagamento).not.toHaveBeenCalled()
  })
})

describe('editar, encerrar e excluir', () => {
  it('edita nome, categoria e valor estimado', async () => {
    const repo = repoFalso()
    expect(await editarContaAPagar(repo, { id: ID, nome: 'Energia', grupo: 'Moradia', valorEstimado: '130' })).toEqual({ ok: true })
    expect(repo.editar).toHaveBeenCalledWith(ID, { nome: 'Energia', grupo: 'Moradia', sub: null, valorEstimado: 130 })
  })
  it('encerra a partir de um mês (último mês = anterior)', async () => {
    const repo = repoFalso()
    expect(await encerrarContaAPagar(repo, { id: ID, mes: '2027-02' })).toEqual({ ok: true })
    expect(repo.encerrar).toHaveBeenCalledWith(ID, '2027-01')
  })
  it('recusa encerrar avulsa ou no primeiro mês', async () => {
    const avulsa = repoFalso({ conta: vi.fn().mockResolvedValue({ ...luz, recorrencia: 'avulsa', dia: null, dataAvulsa: '2026-12-05' }) })
    expect(await encerrarContaAPagar(avulsa, { id: ID, mes: '2027-02' })).toMatchObject({ ok: false })
    const repo = repoFalso()
    expect(await encerrarContaAPagar(repo, { id: ID, mes: '2026-10' })).toMatchObject({ ok: false })
    expect(repo.encerrar).not.toHaveBeenCalled()
  })
  it('exclui só conta da própria casa', async () => {
    const repo = repoFalso()
    expect(await excluirContaAPagar(repo, ID)).toEqual({ ok: true })
    const outra = repoFalso({ conta: vi.fn().mockResolvedValue({ ...luz, casaId: 'outra' }) })
    expect(await excluirContaAPagar(outra, ID)).toMatchObject({ ok: false })
    expect(outra.excluir).not.toHaveBeenCalled()
  })
})
