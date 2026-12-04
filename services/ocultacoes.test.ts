import { describe, expect, it, vi } from 'vitest'
import { abrirOcultacao, lerOcultacao, mostrarLancamento, ocultarLancamento, type LancamentoParaOcultar, type OcultacoesRepo } from './ocultacoes'

const TX = '3f1c2a9e-0000-4000-8000-000000000001'
const MEMBRO = '9a8b7c6d-0000-4000-8000-000000000002'
const HOJE = '2026-12-03'

const avista: LancamentoParaOcultar = { casaId: 'casa-1', casaTipo: 'familia', descricao: 'Loja do presente', contaId: 'conta-1', parcela: null }

function repoFalso(o: Partial<OcultacoesRepo> & { lancamento?: OcultacoesRepo['lancamento'] } = {}) {
  const repo = {
    lancamento: vi.fn(async () => avista as LancamentoParaOcultar | null),
    ocultar: vi.fn(async () => ({ ok: true as const })),
    mostrar: vi.fn(async () => ({ ok: true as const })),
    ocultacaoDe: vi.fn(async () => null),
    membros: vi.fn(async () => []),
    ...o,
  }
  return repo as typeof repo & OcultacoesRepo
}

describe('ocultarLancamento', () => {
  it('oculta de um membro até a data e manda os dados limpos ao banco', async () => {
    const repo = repoFalso()
    const r = await ocultarLancamento(repo, { transacaoId: TX, usuarios: [MEMBRO, MEMBRO], ate: '2026-12-25' }, HOJE)
    expect(r).toEqual({ ok: true })
    expect(repo.ocultar).toHaveBeenCalledWith({ transacaoId: TX, casaToda: false, usuarios: [MEMBRO], ate: '2026-12-25', chave: null })
  })

  it('casa toda ignora a lista de membros', async () => {
    const repo = repoFalso()
    await ocultarLancamento(repo, { transacaoId: TX, casaToda: true, usuarios: [MEMBRO], ate: '2026-12-25' }, HOJE)
    expect(repo.ocultar).toHaveBeenCalledWith(expect.objectContaining({ casaToda: true, usuarios: [] }))
  })

  it('compra parcelada leva a chave da série (para o banco recusar se a série já tem divisão ou projeto)', async () => {
    const repo = repoFalso({ lancamento: vi.fn(async () => ({ ...avista, descricao: 'Loja do presente 2/5', parcela: { atual: 2, total: 5 } })) })
    await ocultarLancamento(repo, { transacaoId: TX, casaToda: true, ate: '2026-12-25' }, HOJE)
    expect(repo.ocultar).toHaveBeenCalledWith(expect.objectContaining({ chave: 'loja do presente|5|conta-1' }))
  })

  it.each([
    ['sem data', {}],
    ['data inválida', { ate: '2026-02-30' }],
    ['data com texto', { ate: 'amanhã' }],
    ['hoje (precisa ser de amanhã em diante)', { ate: HOJE }],
    ['data passada', { ate: '2026-12-01' }],
    ['mais de 1 ano', { ate: '2027-12-04' }],
  ])('recusa %s sem chamar o banco', async (_nome, extra) => {
    const repo = repoFalso()
    const r = await ocultarLancamento(repo, { transacaoId: TX, casaToda: true, ...extra }, HOJE)
    expect(r.ok).toBe(false)
    expect(repo.ocultar).not.toHaveBeenCalled()
  })

  it('aceita amanhã e exatamente 1 ano', async () => {
    const repo = repoFalso()
    expect((await ocultarLancamento(repo, { transacaoId: TX, casaToda: true, ate: '2026-12-04' }, HOJE)).ok).toBe(true)
    expect((await ocultarLancamento(repo, { transacaoId: TX, casaToda: true, ate: '2027-12-03' }, HOJE)).ok).toBe(true)
  })

  it('exige um membro ou a casa toda', async () => {
    const repo = repoFalso()
    const r = await ocultarLancamento(repo, { transacaoId: TX, usuarios: [], ate: '2026-12-25' }, HOJE)
    expect(r).toMatchObject({ ok: false })
    expect(repo.ocultar).not.toHaveBeenCalled()
  })

  it('recusa id de lançamento ou de membro inválido', async () => {
    const repo = repoFalso()
    expect((await ocultarLancamento(repo, { transacaoId: 'x', casaToda: true, ate: '2026-12-25' }, HOJE)).ok).toBe(false)
    expect((await ocultarLancamento(repo, { transacaoId: TX, usuarios: ['x'], ate: '2026-12-25' }, HOJE)).ok).toBe(false)
    expect(repo.ocultar).not.toHaveBeenCalled()
  })

  it('lançamento que a pessoa não enxerga (por exemplo, oculto dela) vira "não encontrado", sem tocar no banco', async () => {
    const repo = repoFalso({ lancamento: vi.fn(async () => null) })
    const r = await ocultarLancamento(repo, { transacaoId: TX, casaToda: true, ate: '2026-12-25' }, HOJE)
    expect(r).toEqual({ ok: false, erro: 'Lançamento não encontrado.' })
    expect(repo.ocultar).not.toHaveBeenCalled()
  })

  it('devolve a mensagem de regra do banco (tag, projeto, pagamento de fatura...)', async () => {
    const repo = repoFalso({ ocultar: vi.fn(async () => ({ ok: false as const, erro: 'Pagamento de fatura e dinheiro entre contas suas não se ocultam.' })) })
    const r = await ocultarLancamento(repo, { transacaoId: TX, casaToda: true, ate: '2026-12-25' }, HOJE)
    expect(r).toEqual({ ok: false, erro: 'Pagamento de fatura e dinheiro entre contas suas não se ocultam.' })
  })

  it('falha inesperada vira mensagem genérica, sem detalhe interno', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const repo = repoFalso({ ocultar: vi.fn(async () => { throw new Error('conexão com o banco caiu em db.interno') }) })
    const r = await ocultarLancamento(repo, { transacaoId: TX, casaToda: true, ate: '2026-12-25' }, HOJE)
    expect(r).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
  })
})

describe('mostrarLancamento', () => {
  it('mostra de novo', async () => {
    const repo = repoFalso()
    expect(await mostrarLancamento(repo, { transacaoId: TX })).toEqual({ ok: true })
    expect(repo.mostrar).toHaveBeenCalledWith(TX)
  })

  it('quem não enxerga o lançamento recebe "não encontrado"', async () => {
    const repo = repoFalso({ lancamento: vi.fn(async () => null) })
    expect(await mostrarLancamento(repo, { transacaoId: TX })).toEqual({ ok: false, erro: 'Lançamento não encontrado.' })
    expect(repo.mostrar).not.toHaveBeenCalled()
  })

  it('devolve a regra do banco ("só quem ocultou pode mostrar")', async () => {
    const repo = repoFalso({ mostrar: vi.fn(async () => ({ ok: false as const, erro: 'Só quem ocultou pode mostrar de novo.' })) })
    expect(await mostrarLancamento(repo, { transacaoId: TX })).toEqual({ ok: false, erro: 'Só quem ocultou pode mostrar de novo.' })
  })
})

describe('lerOcultacao', () => {
  it('devolve a ocultação da pessoa ou null', async () => {
    const salva = { ate: '2026-12-25', casaToda: false, usuarios: [MEMBRO] }
    expect(await lerOcultacao(repoFalso({ ocultacaoDe: vi.fn(async () => salva) }), { transacaoId: TX })).toEqual({ ok: true, dados: salva })
    expect(await lerOcultacao(repoFalso(), { transacaoId: TX })).toEqual({ ok: true, dados: null })
  })

  it('id inválido não chega ao banco', async () => {
    const repo = repoFalso()
    expect((await lerOcultacao(repo, { transacaoId: 1 })).ok).toBe(false)
    expect(repo.ocultacaoDe).not.toHaveBeenCalled()
  })
})

describe('abrirOcultacao', () => {
  const MEMBROS = [{ id: MEMBRO, nome: 'Giselle' }]

  it('devolve hoje, os outros membros, as parcelas e a ocultação atual', async () => {
    const atual = { ate: '2026-12-25', casaToda: false, usuarios: [MEMBRO] }
    const repo = repoFalso({ membros: vi.fn(async () => MEMBROS), ocultacaoDe: vi.fn(async () => atual) })
    const r = await abrirOcultacao(repo, { transacaoId: TX }, HOJE)
    expect(r).toEqual({ ok: true, dados: { hoje: HOJE, membros: MEMBROS, parcelas: null, atual } })
    expect(repo.membros).toHaveBeenCalledWith('casa-1')
  })

  it('compra parcelada devolve o total de parcelas (do banco ou da descrição)', async () => {
    const doBanco = repoFalso({ lancamento: vi.fn(async () => ({ ...avista, parcela: { atual: 2, total: 5 } })) })
    expect((await abrirOcultacao(doBanco, { transacaoId: TX }, HOJE))).toMatchObject({ ok: true, dados: { parcelas: 5 } })
    const daDescricao = repoFalso({ lancamento: vi.fn(async () => ({ ...avista, descricao: 'Loja 3/10' })) })
    expect((await abrirOcultacao(daDescricao, { transacaoId: TX }, HOJE))).toMatchObject({ ok: true, dados: { parcelas: 10 } })
  })

  it('lançamento do "Meu" não abre', async () => {
    const repo = repoFalso({ lancamento: vi.fn(async () => ({ ...avista, casaTipo: 'pessoal' as const })) })
    expect(await abrirOcultacao(repo, { transacaoId: TX }, HOJE)).toEqual({ ok: false, erro: 'Só dá para ocultar lançamentos da Família.' })
    expect(repo.membros).not.toHaveBeenCalled()
  })

  it('id inválido e lançamento que a pessoa não enxerga', async () => {
    expect((await abrirOcultacao(repoFalso(), { transacaoId: 'x' }, HOJE)).ok).toBe(false)
    expect(await abrirOcultacao(repoFalso({ lancamento: vi.fn(async () => null) }), { transacaoId: TX }, HOJE)).toEqual({ ok: false, erro: 'Lançamento não encontrado.' })
  })

  it('falha técnica vira mensagem genérica, sem vazar detalhe', async () => {
    const repo = repoFalso({ lancamento: vi.fn(async () => { throw new Error('segredo interno') }) })
    const r = await abrirOcultacao(repo, { transacaoId: TX }, HOJE)
    expect(r).toEqual({ ok: false, erro: 'Não foi possível abrir agora. Tente de novo em instantes.' })
  })
})
