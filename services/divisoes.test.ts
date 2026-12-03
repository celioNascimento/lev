import { describe, expect, it, vi } from 'vitest'
import { desfazerDivisao, dividirLancamento, lerDivisao, type DivisoesRepo, type LancamentoParaDividir } from './divisoes'

const ID = '11111111-1111-4111-8111-111111111111'
const CONTA = '22222222-2222-4222-8222-222222222222'

const entrada: LancamentoParaDividir = { descricao: 'Transferência Célio', valor: 4775.45, contaId: CONTA, contaTipo: 'BANK', categoria: 'Same person transfer', data: '2026-11-29T00:40:00Z', parcela: null }
const compra: LancamentoParaDividir = { descricao: 'Loja X 2/5', valor: 200, contaId: CONTA, contaTipo: 'CREDIT', categoria: 'Shopping', data: '2026-11-10T12:00:00Z', parcela: { atual: 2, total: 5 } }

function repoFalso(l: LancamentoParaDividir | null, casa: string | null = 'casa-1') {
  const gravar = vi.fn(async () => ({ ok: true as const }))
  const desfazer = vi.fn(async () => {})
  const repo: DivisoesRepo = { obterCasaId: async () => casa, lancamento: async () => l, gravar, desfazer, divisaoSalva: async () => null }
  return { repo, gravar, desfazer }
}

const salarioE13 = [
  { grupo: 'Salário', natureza: 'renda', valor: 3000 },
  { grupo: '13º salário', natureza: 'renda', valor: 1775.45 },
]

describe('dividirLancamento', () => {
  it('divide a entrada de R$ 4.775,45 em salário + 13º', async () => {
    const { repo, gravar } = repoFalso(entrada)
    const r = await dividirLancamento(repo, { transacaoId: ID, partes: salarioE13 })
    expect(r.ok).toBe(true)
    expect(gravar).toHaveBeenCalledWith(ID, [
      { grupo: 'Salário', sub: null, natureza: 'renda', valor: 3000 },
      { grupo: '13º salário', sub: null, natureza: 'renda', valor: 1775.45 },
    ], null)
  })

  it('não grava quando a soma não bate, com mensagem clara', async () => {
    const { repo, gravar } = repoFalso(entrada)
    const r = await dividirLancamento(repo, { transacaoId: ID, partes: [{ grupo: 'Salário', natureza: 'renda', valor: 3000 }, { grupo: '13º salário', natureza: 'renda', valor: 1000 }] })
    expect(r).toEqual({ ok: false, erro: 'A soma das partes precisa ser igual ao valor do lançamento.' })
    expect(gravar).not.toHaveBeenCalled()
  })

  it('exige login/casa, lançamento visível e id válido', async () => {
    expect((await dividirLancamento(repoFalso(entrada, null).repo, { transacaoId: ID, partes: salarioE13 })).ok).toBe(false)
    expect((await dividirLancamento(repoFalso(null).repo, { transacaoId: ID, partes: salarioE13 })).ok).toBe(false)
    expect((await dividirLancamento(repoFalso(entrada).repo, { transacaoId: 'x', partes: salarioE13 })).ok).toBe(false)
    expect((await dividirLancamento(repoFalso(entrada).repo, { transacaoId: ID, partes: 'x' })).ok).toBe(false)
  })

  it('categoria de gasto numa entrada, e de renda num gasto, são recusadas', async () => {
    const gastoNaEntrada = [{ grupo: 'Mercado', natureza: 'gasto', valor: 4000 }, { grupo: 'Casa e contas', natureza: 'gasto', valor: 775.45 }]
    expect((await dividirLancamento(repoFalso(entrada).repo, { transacaoId: ID, partes: gastoNaEntrada })).ok).toBe(false)
    const rendaNoGasto = [{ grupo: 'Salário', natureza: 'renda', valor: 100 }, { grupo: 'Férias', natureza: 'renda', valor: 100 }]
    expect((await dividirLancamento(repoFalso(compra).repo, { transacaoId: ID, partes: rendaNoGasto })).ok).toBe(false)
  })

  it('divide um gasto do cartão e, com "todas as parcelas", manda a chave da compra', async () => {
    const { repo, gravar } = repoFalso(compra)
    const partes = [{ grupo: 'Compras', natureza: 'gasto', valor: 120 }, { grupo: 'Casa e contas', sub: 'Limpeza', natureza: 'gasto', valor: 80 }]
    expect((await dividirLancamento(repo, { transacaoId: ID, partes })).ok).toBe(true)
    expect(gravar).toHaveBeenLastCalledWith(ID, expect.any(Array), null)
    expect((await dividirLancamento(repo, { transacaoId: ID, partes, todasParcelas: true })).ok).toBe(true)
    expect(gravar).toHaveBeenLastCalledWith(ID, expect.any(Array), expect.stringMatching(new RegExp(`\\|5\\|${CONTA}$`)))
  })

  it('"todas as parcelas" numa compra que não é parcelada é recusado', async () => {
    const { repo, gravar } = repoFalso({ ...compra, descricao: 'Mercado Casa', parcela: null })
    const r = await dividirLancamento(repo, { transacaoId: ID, partes: [{ grupo: 'Compras', natureza: 'gasto', valor: 100 }, { grupo: 'Mercado', natureza: 'gasto', valor: 100 }], todasParcelas: true })
    expect(r).toEqual({ ok: false, erro: 'Essa compra não é parcelada.' })
    expect(gravar).not.toHaveBeenCalled()
  })

  it('devolve a mensagem do banco sem esconder o motivo', async () => {
    const { repo } = repoFalso(entrada)
    repo.gravar = async () => ({ ok: false, erro: 'Este lançamento está marcado como dinheiro entre contas suas e não se divide.' })
    const r = await dividirLancamento(repo, { transacaoId: ID, partes: salarioE13 })
    expect(r).toEqual({ ok: false, erro: 'Este lançamento está marcado como dinheiro entre contas suas e não se divide.' })
  })

  it('erro inesperado vira mensagem genérica, sem detalhe técnico', async () => {
    const { repo } = repoFalso(entrada)
    repo.gravar = async () => { throw new Error('connection reset') }
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await dividirLancamento(repo, { transacaoId: ID, partes: salarioE13 })
    spy.mockRestore()
    expect(r).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
  })
})

describe('desfazerDivisao', () => {
  it('apaga a divisão do lançamento e, se parcelado, a da compra', async () => {
    const a = repoFalso(entrada)
    expect((await desfazerDivisao(a.repo, { transacaoId: ID })).ok).toBe(true)
    expect(a.desfazer).toHaveBeenCalledWith(ID, null)
    const b = repoFalso(compra)
    await desfazerDivisao(b.repo, { transacaoId: ID })
    expect(b.desfazer).toHaveBeenCalledWith(ID, expect.stringMatching(/\|5\|/))
  })
  it('sem login ou lançamento, não apaga', async () => {
    const a = repoFalso(entrada, null)
    expect((await desfazerDivisao(a.repo, { transacaoId: ID })).ok).toBe(false)
    expect(a.desfazer).not.toHaveBeenCalled()
    const b = repoFalso(null)
    expect((await desfazerDivisao(b.repo, { transacaoId: ID })).ok).toBe(false)
  })
})

describe('lerDivisao', () => {
  it('entrada em conta: abre com o total e categoria de renda, sem divisão ainda', async () => {
    const r = await lerDivisao(repoFalso(entrada).repo, { transacaoId: ID })
    expect(r).toEqual({ ok: true, dados: { total: 4775.45, natureza: 'renda', partes: null, parcelada: false, daCompra: false } })
  })
  it('compra parcelada com divisão da compra: devolve as partes ajustadas a esta parcela', async () => {
    const { repo } = repoFalso({ ...compra, valor: 90 })
    repo.divisaoSalva = async () => ({ daCompra: true, divisao: { base: 100, partes: [{ grupo: 'Compras', sub: null, natureza: 'gasto', valor: 60 }, { grupo: 'Casa e contas', sub: null, natureza: 'gasto', valor: 40 }] } })
    const r = await lerDivisao(repo, { transacaoId: ID })
    expect(r.ok && r.dados.partes?.map((p) => p.valor)).toEqual([54, 36])
    expect(r.ok && r.dados.daCompra).toBe(true)
    expect(r.ok && r.dados.parcelada).toBe(true)
  })
  it('pagamento de fatura não se divide (natureza nula)', async () => {
    const r = await lerDivisao(repoFalso({ ...entrada, valor: -500, categoria: 'Credit card payment', descricao: 'Pagamento de fatura' }).repo, { transacaoId: ID })
    expect(r.ok && r.dados.natureza).toBeNull()
  })
  it('abre mesmo sem uma casa única (visão "Tudo"): ler só depende do que a pessoa enxerga', async () => {
    const r = await lerDivisao(repoFalso(entrada, null).repo, { transacaoId: ID })
    expect(r.ok && r.dados.natureza).toBe('renda')
  })
  it('lançamento que a pessoa não enxerga devolve erro', async () => {
    expect((await lerDivisao(repoFalso(null).repo, { transacaoId: ID })).ok).toBe(false)
  })
})
