import { describe, expect, it, vi } from 'vitest'
import { removerOrcamentoSub, salvarOrcamentos, validarItens, type OrcamentosRepo } from './orcamentos'

function repoFalso(casa: string | null = 'casa-1') {
  const r: OrcamentosRepo = {
    obterCasaId: vi.fn(async () => casa),
    salvarTetosGrupo: vi.fn(async () => {}),
    salvarTetosSub: vi.fn(async () => {}),
    removerTetoSub: vi.fn(async () => {}),
  }
  return r
}

describe('validarItens', () => {
  it('limpa nomes, aceita valor no formato brasileiro e transforma subcategoria vazia em nula', () => {
    const r = validarItens([
      { grupo: '  Mercado ', teto: '1.200,50' },
      { grupo: 'Casa e contas', sub: ' Energia ', teto: 210 },
      { grupo: 'Pet', sub: '', teto: '90' },
    ])
    expect(r).toEqual({
      ok: true,
      itens: [
        { grupo: 'Mercado', sub: null, teto: 1200.5 },
        { grupo: 'Casa e contas', sub: 'Energia', teto: 210 },
        { grupo: 'Pet', sub: null, teto: 90 },
      ],
    })
  })
  it('linha repetida fica com a última', () => {
    const r = validarItens([{ grupo: 'Mercado', teto: 100 }, { grupo: 'Mercado', teto: 150 }])
    expect(r).toEqual({ ok: true, itens: [{ grupo: 'Mercado', sub: null, teto: 150 }] })
  })
  it('recusa lista vazia, que não é lista e linhas inválidas', () => {
    expect(validarItens([]).ok).toBe(false)
    expect(validarItens('x').ok).toBe(false)
    expect(validarItens(null).ok).toBe(false)
    expect(validarItens([null]).ok).toBe(false)
    expect(validarItens([{ grupo: '', teto: 10 }]).ok).toBe(false)
    expect(validarItens([{ grupo: 'Mercado', sub: 'x'.repeat(41), teto: 10 }]).ok).toBe(false)
  })
  it('teto zero, negativo ou texto é recusado e a mensagem diz qual linha', () => {
    for (const teto of [0, -5, 'abc', '']) expect(validarItens([{ grupo: 'Mercado', teto }]).ok).toBe(false)
    const r = validarItens([{ grupo: 'Casa e contas', sub: 'Energia', teto: 0 }])
    expect(r.ok === false && r.erro).toContain('Casa e contas › Energia')
  })
  it('recusa lotes grandes demais', () => {
    const muitos = Array.from({ length: 301 }, (_, i) => ({ grupo: `G${i}`, teto: 10 }))
    expect(validarItens(muitos).ok).toBe(false)
  })
})

describe('salvarOrcamentos', () => {
  it('grava categorias e subcategorias de uma vez, cada uma na sua tabela', async () => {
    const r = repoFalso()
    const res = await salvarOrcamentos(r, { itens: [{ grupo: 'Mercado', teto: '900' }, { grupo: 'Casa e contas', sub: 'Energia', teto: '210' }, { grupo: 'Casa e contas', teto: '1500' }] })
    expect(res).toEqual({ ok: true, afetadas: 3 })
    expect(r.salvarTetosGrupo).toHaveBeenCalledWith('casa-1', [{ grupo: 'Mercado', teto: 900 }, { grupo: 'Casa e contas', teto: 1500 }])
    expect(r.salvarTetosSub).toHaveBeenCalledWith('casa-1', [{ grupo: 'Casa e contas', sub: 'Energia', teto: 210 }])
  })
  it('só categorias: não toca na tabela das subcategorias (que pode nem existir ainda)', async () => {
    const r = repoFalso()
    await salvarOrcamentos(r, { itens: [{ grupo: 'Mercado', teto: 900 }] })
    expect(r.salvarTetosSub).not.toHaveBeenCalled()
  })
  it('uma linha inválida impede tudo: nada é gravado', async () => {
    const r = repoFalso()
    const res = await salvarOrcamentos(r, { itens: [{ grupo: 'Mercado', teto: 900 }, { grupo: 'Pet', teto: 'abc' }] })
    expect(res.ok).toBe(false)
    expect(r.obterCasaId).not.toHaveBeenCalled()
    expect(r.salvarTetosGrupo).not.toHaveBeenCalled()
  })
  it('sem casa confirmada (sessão sem segundo fator), nega e não grava', async () => {
    const r = repoFalso(null)
    const res = await salvarOrcamentos(r, { itens: [{ grupo: 'Mercado', teto: 900 }] })
    expect(res.ok).toBe(false)
    expect(r.salvarTetosGrupo).not.toHaveBeenCalled()
  })
  it('falha do banco vira mensagem amigável, sem vazar o erro técnico', async () => {
    const r = repoFalso()
    r.salvarTetosGrupo = vi.fn(async () => { throw new Error('connection refused 10.0.0.1') })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await salvarOrcamentos(r, { itens: [{ grupo: 'Mercado', teto: 900 }] })
    expect(res).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
    log.mockRestore()
  })
})

describe('removerOrcamentoSub', () => {
  it('remove o teto da subcategoria', async () => {
    const r = repoFalso()
    expect(await removerOrcamentoSub(r, { grupo: 'Casa e contas', sub: ' Energia ' })).toEqual({ ok: true })
    expect(r.removerTetoSub).toHaveBeenCalledWith('casa-1', 'Casa e contas', 'Energia')
  })
  it('exige a subcategoria e a sessão', async () => {
    const r = repoFalso()
    expect((await removerOrcamentoSub(r, { grupo: 'Casa e contas', sub: '' })).ok).toBe(false)
    expect((await removerOrcamentoSub(repoFalso(null), { grupo: 'Casa e contas', sub: 'Energia' })).ok).toBe(false)
    expect(r.removerTetoSub).not.toHaveBeenCalled()
  })
})
