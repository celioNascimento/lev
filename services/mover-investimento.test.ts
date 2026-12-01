import { describe, expect, it, vi } from 'vitest'
import { moverInvestimento, previaMoverInvestimento, resumoDaPreviaInvestimento, type MoverInvestimentoRepo } from './mover-investimento'

const INV = '11111111-1111-4111-8111-111111111111'
const casas = [
  { id: 'fam', tipo: 'familia' as const },
  { id: 'meu', tipo: 'pessoal' as const },
]
const dados = { dias_historico: 12, categorias: 1 }

function repo(o: Partial<MoverInvestimentoRepo> = {}): MoverInvestimentoRepo {
  return {
    listarCasas: vi.fn(async () => casas),
    casaDoInvestimento: vi.fn(async () => 'fam'),
    chamar: vi.fn(async () => ({ ok: true as const, dados })),
    ...o,
  }
}

describe('mover investimento de espaço', () => {
  it('a prévia chama o banco sem executar e traduz os números', async () => {
    const r = repo()
    const res = await previaMoverInvestimento(r, { investimentoId: INV, destino: 'meu' })
    expect(r.chamar).toHaveBeenCalledWith(INV, 'meu', false)
    expect(res).toEqual({ ok: true, executado: false, previa: { diasHistorico: 12, categorias: 1 } })
  })
  it('mover executa de verdade, para a casa do destino escolhido', async () => {
    const r = repo({ casaDoInvestimento: vi.fn(async () => 'meu') })
    const res = await moverInvestimento(r, { investimentoId: INV, destino: 'familia' })
    expect(r.chamar).toHaveBeenCalledWith(INV, 'fam', true)
    expect(res.ok && res.executado).toBe(true)
  })
  it('recusa investimento que não é da pessoa, sem chamar o banco', async () => {
    const r = repo({ casaDoInvestimento: vi.fn(async () => 'casa-de-outro') })
    expect(await moverInvestimento(r, { investimentoId: INV, destino: 'meu' })).toEqual({ ok: false, erro: 'Investimento não encontrado.' })
    const r2 = repo({ casaDoInvestimento: vi.fn(async () => null) })
    expect(await moverInvestimento(r2, { investimentoId: INV, destino: 'meu' })).toEqual({ ok: false, erro: 'Investimento não encontrado.' })
    expect(r.chamar).not.toHaveBeenCalled()
    expect(r2.chamar).not.toHaveBeenCalled()
  })
  it('recusa entrada inválida antes de consultar qualquer coisa', async () => {
    const r = repo()
    expect((await moverInvestimento(r, { investimentoId: 'x', destino: 'meu' })).ok).toBe(false)
    expect((await moverInvestimento(r, { investimentoId: INV, destino: 'tudo' })).ok).toBe(false)
    expect(r.listarCasas).not.toHaveBeenCalled()
  })
  it('sem espaço pessoal, não adivinha o destino', async () => {
    const r = repo({ listarCasas: vi.fn(async () => [casas[0]]) })
    expect((await moverInvestimento(r, { investimentoId: INV, destino: 'meu' })).ok).toBe(false)
    expect(r.chamar).not.toHaveBeenCalled()
  })
  it('repassa a mensagem do banco e esconde falha técnica', async () => {
    const msg = repo({ chamar: vi.fn(async () => ({ ok: false as const, erro: 'Este investimento já está neste espaço.' })) })
    expect(await moverInvestimento(msg, { investimentoId: INV, destino: 'meu' })).toEqual({ ok: false, erro: 'Este investimento já está neste espaço.' })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const quebra = repo({ chamar: vi.fn(async () => { throw new Error('connection reset 10.0.0.1') }) })
    expect(await moverInvestimento(quebra, { investimentoId: INV, destino: 'meu' })).toEqual({ ok: false, erro: 'Não foi possível mover agora. Tente de novo em instantes.' })
    spy.mockRestore()
  })
  it('o resumo fala do histórico e da categoria, e diz que nada se desfaz', () => {
    expect(resumoDaPreviaInvestimento({ diasHistorico: 12, categorias: 1 })).toEqual([
      '12 dias de histórico vão junto.',
      'A categoria que você deu a esta aplicação também vai junto.',
      'Nada é desfeito: só muda o espaço.',
    ])
    expect(resumoDaPreviaInvestimento({ diasHistorico: 1, categorias: 0 })[0]).toBe('1 dia de histórico vai junto.')
    expect(resumoDaPreviaInvestimento({ diasHistorico: 0, categorias: 0 })[0]).toBe('Ainda não há histórico para levar.')
  })
})
