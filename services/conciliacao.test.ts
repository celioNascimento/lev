import { describe, expect, it, vi } from 'vitest'
import { consolidarPar, lerLigacoes, previaConsolidacao, recusarPar, type ConciliacaoRepo } from './conciliacao'

const M = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const herda = { categoria: 1, observacao: 0, tags: 0, ajustes: 0, fatura: 0, projeto: 0, veiculo: 0 }

function repoFalso(sobre: Partial<ConciliacaoRepo> = {}): ConciliacaoRepo {
  return {
    obterCasaId: vi.fn().mockResolvedValue('casa-1'),
    parValido: vi.fn().mockResolvedValue(true),
    consolidar: vi.fn().mockResolvedValue({ ok: true, executado: true, herda }),
    recusar: vi.fn().mockResolvedValue(undefined),
    ligacoes: vi.fn().mockResolvedValue({ recusados: [{ manualId: M, bancoId: B }], bancoLigados: ['x'], manuaisLigados: ['y'] }),
    ...sobre,
  }
}

describe('consolidarPar', () => {
  it('junta: chama a função do banco com executar = true', async () => {
    const repo = repoFalso()
    expect(await consolidarPar(repo, { manualId: M, bancoId: B })).toEqual({ ok: true, executado: true, herda })
    expect(repo.consolidar).toHaveBeenCalledWith('casa-1', M, B, true)
  })

  it('recusa ids que não são ids, ou o mesmo lançamento duas vezes, sem tocar no banco', async () => {
    const repo = repoFalso()
    for (const e of [{ manualId: 'x', bancoId: B }, { manualId: M, bancoId: undefined }, { manualId: M, bancoId: M }]) {
      const r = await consolidarPar(repo, e)
      expect(r).toMatchObject({ ok: false, codigo: 'invalido:lancamentos' })
    }
    expect(repo.obterCasaId).not.toHaveBeenCalled()
    expect(repo.consolidar).not.toHaveBeenCalled()
  })

  it('sem acesso à casa, não faz nada', async () => {
    const repo = repoFalso({ obterCasaId: vi.fn().mockResolvedValue(null) })
    expect(await consolidarPar(repo, { manualId: M, bancoId: B })).toEqual({ ok: false, erro: 'Não foi possível confirmar o seu acesso. Entre de novo.' })
    expect(repo.consolidar).not.toHaveBeenCalled()
  })

  it('par que a pessoa não enxerga ou que não é manual × banco: não chama a função', async () => {
    const repo = repoFalso({ parValido: vi.fn().mockResolvedValue(false) })
    const r = await consolidarPar(repo, { manualId: M, bancoId: B })
    expect(r.ok).toBe(false)
    expect(repo.consolidar).not.toHaveBeenCalled()
  })

  it('conflito do banco volta em português, com o código, e nada some', async () => {
    const repo = repoFalso({ consolidar: vi.fn().mockResolvedValue({ ok: false, codigo: 'conflito:divisao' }) })
    const r = await consolidarPar(repo, { manualId: M, bancoId: B })
    expect(r).toEqual({ ok: false, codigo: 'conflito:divisao', erro: 'Um dos dois está dividido em categorias. Desfaça a divisão e tente de novo.' })
  })

  it('falha inesperada não vaza detalhe técnico', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const repo = repoFalso({ consolidar: vi.fn().mockRejectedValue(new Error('connection refused 10.0.0.5')) })
    const r = await consolidarPar(repo, { manualId: M, bancoId: B })
    expect(r).toEqual({ ok: false, erro: 'Não foi possível juntar agora. Tente de novo em instantes.' })
    spy.mockRestore()
  })
})

describe('previaConsolidacao', () => {
  it('chama a função com executar = false e devolve o que seria herdado', async () => {
    const repo = repoFalso({ consolidar: vi.fn().mockResolvedValue({ ok: true, executado: false, herda }) })
    const r = await previaConsolidacao(repo, { manualId: M, bancoId: B })
    expect(r).toEqual({ ok: true, executado: false, herda })
    expect(repo.consolidar).toHaveBeenCalledWith('casa-1', M, B, false)
  })
})

describe('recusarPar', () => {
  it('guarda a recusa depois de conferir o par', async () => {
    const repo = repoFalso()
    expect(await recusarPar(repo, { manualId: M, bancoId: B })).toEqual({ ok: true })
    expect(repo.recusar).toHaveBeenCalledWith('casa-1', M, B)
  })
  it('não guarda se o par não é válido, os ids são ruins ou não há acesso', async () => {
    const r1 = repoFalso({ parValido: vi.fn().mockResolvedValue(false) })
    expect((await recusarPar(r1, { manualId: M, bancoId: B })).ok).toBe(false)
    expect(r1.recusar).not.toHaveBeenCalled()
    const r2 = repoFalso()
    expect((await recusarPar(r2, { manualId: 'x', bancoId: B })).ok).toBe(false)
    expect(r2.recusar).not.toHaveBeenCalled()
    const r3 = repoFalso({ obterCasaId: vi.fn().mockResolvedValue(null) })
    expect((await recusarPar(r3, { manualId: M, bancoId: B })).ok).toBe(false)
    expect(r3.recusar).not.toHaveBeenCalled()
  })
  it('falha ao gravar vira mensagem geral', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const repo = repoFalso({ recusar: vi.fn().mockRejectedValue(new Error('x')) })
    expect(await recusarPar(repo, { manualId: M, bancoId: B })).toEqual({ ok: false, erro: 'Não foi possível juntar agora. Tente de novo em instantes.' })
    spy.mockRestore()
  })
})

describe('lerLigacoes', () => {
  it('devolve o que o repositório leu para a casa', async () => {
    const repo = repoFalso()
    expect(await lerLigacoes(repo)).toEqual({ recusados: [{ manualId: M, bancoId: B }], bancoLigados: ['x'], manuaisLigados: ['y'] })
    expect(repo.ligacoes).toHaveBeenCalledWith('casa-1')
  })
  it('sem casa ou com falha, volta vazio (a tela abre sem as ligações)', async () => {
    const vazio = { recusados: [], bancoLigados: [], manuaisLigados: [] }
    expect(await lerLigacoes(repoFalso({ obterCasaId: vi.fn().mockResolvedValue(null) }))).toEqual(vazio)
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(await lerLigacoes(repoFalso({ ligacoes: vi.fn().mockRejectedValue(new Error('x')) }))).toEqual(vazio)
    spy.mockRestore()
  })
})
