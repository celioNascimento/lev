import { describe, expect, it, vi } from 'vitest'
import { apagarContaManual, apagarLancamento, atualizarLancamento, criarContaManual, criarLancamento, type ManualRepo } from './manual'

const CONTA = '11111111-1111-4111-8111-111111111111'
const LANC = '22222222-2222-4222-8222-222222222222'
const HOJE = '2026-11-28'

function repoFalso(sobre: Partial<ManualRepo> = {}): ManualRepo {
  return {
    obterCasaId: vi.fn().mockResolvedValue('casa-1'),
    conta: vi.fn().mockResolvedValue({ tipo: 'BANK', manual: true }),
    criarConta: vi.fn().mockResolvedValue('ok'),
    contarLancamentos: vi.fn().mockResolvedValue(0),
    apagarConta: vi.fn().mockResolvedValue(undefined),
    lancamentoManual: vi.fn().mockResolvedValue({ contaTipo: 'BANK' }),
    criarLancamento: vi.fn().mockResolvedValue(LANC),
    atualizarLancamento: vi.fn().mockResolvedValue(undefined),
    apagarLancamento: vi.fn().mockResolvedValue(undefined),
    salvarRegraTransacao: vi.fn().mockResolvedValue(undefined),
    apagarRegraTransacao: vi.fn().mockResolvedValue(undefined),
    salvarNota: vi.fn().mockResolvedValue(undefined),
    removerNota: vi.fn().mockResolvedValue(undefined),
    ...sobre,
  }
}
const entrada = { contaId: CONTA, descricao: 'Padaria', valor: '12,50', tipo: 'gasto', data: '2026-11-27', grupo: 'Alimentação', nota: 'pão e leite' }

describe('criarContaManual', () => {
  it('cria com o nome limpo e o saldo inicial', async () => {
    const repo = repoFalso()
    expect(await criarContaManual(repo, { nome: ' Carteira ', saldoInicial: '100,00' })).toEqual({ ok: true })
    expect(repo.criarConta).toHaveBeenCalledWith('casa-1', 'Carteira', 100)
  })
  it('avisa nome repetido e recusa nome ruim sem tocar no banco', async () => {
    expect(await criarContaManual(repoFalso({ criarConta: vi.fn().mockResolvedValue('repetida') }), { nome: 'Carteira' })).toMatchObject({ ok: false, erro: expect.stringMatching(/já tem/) })
    const repo = repoFalso()
    expect(await criarContaManual(repo, { nome: 'a' })).toMatchObject({ ok: false })
    expect(repo.criarConta).not.toHaveBeenCalled()
  })
  it('sem acesso à casa não grava', async () => {
    const repo = repoFalso({ obterCasaId: vi.fn().mockResolvedValue(null) })
    expect(await criarContaManual(repo, { nome: 'Carteira' })).toMatchObject({ ok: false })
    expect(repo.criarConta).not.toHaveBeenCalled()
  })
})

describe('apagarContaManual', () => {
  it('apaga conta manual vazia', async () => {
    const repo = repoFalso()
    expect(await apagarContaManual(repo, CONTA)).toEqual({ ok: true })
    expect(repo.apagarConta).toHaveBeenCalledWith(CONTA)
  })
  it('não apaga conta do banco nem conta com lançamentos', async () => {
    const doBanco = repoFalso({ conta: vi.fn().mockResolvedValue({ tipo: 'BANK', manual: false }) })
    expect(await apagarContaManual(doBanco, CONTA)).toMatchObject({ ok: false })
    expect(doBanco.apagarConta).not.toHaveBeenCalled()
    const comLanc = repoFalso({ contarLancamentos: vi.fn().mockResolvedValue(3) })
    expect(await apagarContaManual(comLanc, CONTA)).toMatchObject({ ok: false, erro: expect.stringMatching(/Apague antes/) })
    expect(comLanc.apagarConta).not.toHaveBeenCalled()
  })
  it('id inválido é recusado', async () => {
    expect(await apagarContaManual(repoFalso(), 'x')).toMatchObject({ ok: false })
  })
})

describe('criarLancamento com subcategoria (pedido do Muse)', () => {
  it('guarda a categoria com a subcategoria e a nota', async () => {
    const repo = repoFalso()
    expect(await criarLancamento(repo, { ...entrada, grupo: 'Lazer', sub: 'Cinema' }, HOJE)).toEqual({ ok: true })
    expect(repo.salvarRegraTransacao).toHaveBeenCalledWith('casa-1', LANC, 'Lazer', 'Cinema')
  })
  it('sem subcategoria segue como antes (só a categoria)', async () => {
    const repo = repoFalso()
    await criarLancamento(repo, { ...entrada, grupo: 'Lazer' }, HOJE)
    expect(repo.salvarRegraTransacao).toHaveBeenCalledWith('casa-1', LANC, 'Lazer')
  })
  it('subcategoria sem categoria (cairia em Outros) ou com mais de 40 letras é recusada sem gravar', async () => {
    const repo = repoFalso()
    expect(await criarLancamento(repo, { ...entrada, grupo: undefined, sub: 'Cinema' }, HOJE)).toMatchObject({ ok: false })
    expect(await criarLancamento(repo, { ...entrada, grupo: 'Lazer', sub: 'a'.repeat(41) }, HOJE)).toMatchObject({ ok: false })
    expect(repo.criarLancamento).not.toHaveBeenCalled()
  })
})

describe('criarLancamento', () => {
  it('grava o gasto negativo na conta corrente, com data ao meio-dia, categoria e observação', async () => {
    const repo = repoFalso()
    expect(await criarLancamento(repo, entrada, HOJE)).toEqual({ ok: true })
    expect(repo.criarLancamento).toHaveBeenCalledWith('casa-1', { contaId: CONTA, descricao: 'Padaria', valor: -12.5, tipo: 'DEBIT', dataISO: '2026-11-27T12:00:00-03:00' })
    expect(repo.salvarRegraTransacao).toHaveBeenCalledWith('casa-1', LANC, 'Alimentação')
    expect(repo.salvarNota).toHaveBeenCalledWith('casa-1', LANC, 'pão e leite')
  })
  it('compra manual no cartão fica positiva', async () => {
    const repo = repoFalso({ conta: vi.fn().mockResolvedValue({ tipo: 'CREDIT', manual: false }) })
    await criarLancamento(repo, entrada, HOJE)
    expect(repo.criarLancamento).toHaveBeenCalledWith('casa-1', expect.objectContaining({ valor: 12.5, tipo: 'DEBIT' }))
  })
  it('categoria Outros e observação vazia não criam regra nem nota', async () => {
    const repo = repoFalso()
    await criarLancamento(repo, { ...entrada, grupo: 'Outros', nota: '' }, HOJE)
    expect(repo.salvarRegraTransacao).not.toHaveBeenCalled()
    expect(repo.salvarNota).not.toHaveBeenCalled()
  })
  it('recusa data futura, valor zero e conta inexistente sem gravar', async () => {
    const repo = repoFalso()
    expect(await criarLancamento(repo, { ...entrada, data: '2026-12-01' }, HOJE)).toMatchObject({ ok: false })
    expect(await criarLancamento(repo, { ...entrada, valor: '0' }, HOJE)).toMatchObject({ ok: false })
    expect(await criarLancamento(repoFalso({ conta: vi.fn().mockResolvedValue(null) }), entrada, HOJE)).toMatchObject({ ok: false, erro: 'Conta não encontrada.' })
    expect(repo.criarLancamento).not.toHaveBeenCalled()
  })
  it('erro do banco vira mensagem amigável, sem vazar detalhe', async () => {
    const r = await criarLancamento(repoFalso({ criarLancamento: vi.fn().mockRejectedValue(new Error('detalhe interno')) }), entrada, HOJE)
    expect(r).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
  })
})

describe('atualizarLancamento e apagarLancamento', () => {
  it('edita só lançamento manual e recalcula o sinal', async () => {
    const repo = repoFalso()
    expect(await atualizarLancamento(repo, { ...entrada, id: LANC, tipo: 'entrada' }, HOJE)).toEqual({ ok: true })
    expect(repo.atualizarLancamento).toHaveBeenCalledWith(LANC, expect.objectContaining({ valor: 12.5, tipo: 'CREDIT' }))
  })
  it('recusa editar ou apagar o que veio do banco', async () => {
    const repo = repoFalso({ lancamentoManual: vi.fn().mockResolvedValue(null) })
    expect(await atualizarLancamento(repo, { ...entrada, id: LANC }, HOJE)).toMatchObject({ ok: false })
    expect(await apagarLancamento(repo, LANC)).toMatchObject({ ok: false })
    expect(repo.atualizarLancamento).not.toHaveBeenCalled()
    expect(repo.apagarLancamento).not.toHaveBeenCalled()
  })
  it('apaga lançamento manual', async () => {
    const repo = repoFalso()
    expect(await apagarLancamento(repo, LANC)).toEqual({ ok: true })
    expect(repo.apagarLancamento).toHaveBeenCalledWith(LANC)
  })
})
