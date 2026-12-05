import { describe, expect, it, vi } from 'vitest'
import { excluirOrcamentoLinha, incluirOrcamentoLinha, removerOrcamentoSub, salvarOrcamentos, validarItens, type OrcamentosRepo } from './orcamentos'

function repoFalso(casa: string | null = 'casa-1') {
  const r: OrcamentosRepo = {
    obterCasaId: vi.fn(async () => casa),
    salvarTetosGrupo: vi.fn(async () => {}),
    salvarTetosSub: vi.fn(async () => {}),
    removerTetoSub: vi.fn(async () => {}),
    excluirLinha: vi.fn(async () => {}),
    desfazerExclusao: vi.fn(async () => {}),
    categoriaExcluida: vi.fn(async () => false),
    categoriasExistentes: vi.fn(async () => ['Viagem']),
    criarCategoria: vi.fn(async () => {}),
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

describe('excluirOrcamentoLinha', () => {
  it('exclui a categoria (sub nulo), com o nome limpo', async () => {
    const repo = repoFalso()
    expect(await excluirOrcamentoLinha(repo, { grupo: '  Mercado ' })).toEqual({ ok: true })
    expect(repo.excluirLinha).toHaveBeenCalledWith('casa-1', 'Mercado', null)
  })
  it('exclui só a subcategoria', async () => {
    const repo = repoFalso()
    await excluirOrcamentoLinha(repo, { grupo: 'Casa e contas', sub: ' Energia ' })
    expect(repo.excluirLinha).toHaveBeenCalledWith('casa-1', 'Casa e contas', 'Energia')
  })
  it('subcategoria vazia vale como categoria inteira', async () => {
    const repo = repoFalso()
    await excluirOrcamentoLinha(repo, { grupo: 'Pet', sub: '' })
    expect(repo.excluirLinha).toHaveBeenCalledWith('casa-1', 'Pet', null)
  })
  it('recusa nome inválido e quem não é da casa, sem gravar nada', async () => {
    const repo = repoFalso()
    expect((await excluirOrcamentoLinha(repo, { grupo: '' })).ok).toBe(false)
    expect((await excluirOrcamentoLinha(repo, { grupo: 'Em processamento' })).ok).toBe(false)
    const sem = repoFalso(null)
    expect((await excluirOrcamentoLinha(sem, { grupo: 'Mercado' })).ok).toBe(false)
    expect(repo.excluirLinha).not.toHaveBeenCalled()
    expect(sem.excluirLinha).not.toHaveBeenCalled()
  })
  it('falha do banco vira mensagem amigável', async () => {
    const repo = repoFalso()
    vi.mocked(repo.excluirLinha).mockRejectedValueOnce(new Error('boom'))
    const r = await excluirOrcamentoLinha(repo, { grupo: 'Mercado' })
    expect(r).toMatchObject({ ok: false })
  })
})

describe('incluirOrcamentoLinha', () => {
  it('categoria nova: cria a categoria de verdade e grava o teto', async () => {
    const repo = repoFalso()
    expect(await incluirOrcamentoLinha(repo, { grupo: '  Pets  ', teto: '150,50' })).toEqual({ ok: true })
    expect(repo.criarCategoria).toHaveBeenCalledWith('casa-1', 'Pets')
    expect(repo.desfazerExclusao).toHaveBeenCalledWith('casa-1', 'Pets', null)
    expect(repo.salvarTetosGrupo).toHaveBeenCalledWith('casa-1', [{ grupo: 'Pets', teto: 150.5 }])
  })
  it('nome de categoria que já existe (do Levia ou da pessoa, sem olhar caixa e acento): usa o nome dela, não cria outra e traz de volta', async () => {
    const repo = repoFalso()
    await incluirOrcamentoLinha(repo, { grupo: 'saude', teto: 300 })
    await incluirOrcamentoLinha(repo, { grupo: 'viagem', teto: 400 })
    expect(repo.criarCategoria).not.toHaveBeenCalled()
    expect(repo.salvarTetosGrupo).toHaveBeenNthCalledWith(1, 'casa-1', [{ grupo: 'Saúde', teto: 300 }])
    expect(repo.salvarTetosGrupo).toHaveBeenNthCalledWith(2, 'casa-1', [{ grupo: 'Viagem', teto: 400 }])
    expect(repo.desfazerExclusao).toHaveBeenCalledWith('casa-1', 'Saúde', null)
  })
  it('subcategoria: grava o teto dentro da categoria e traz de volta se estava excluída', async () => {
    const repo = repoFalso()
    expect(await incluirOrcamentoLinha(repo, { grupo: 'Mercado', sub: ' Feira ', teto: 90 })).toEqual({ ok: true })
    expect(repo.criarCategoria).not.toHaveBeenCalled()
    expect(repo.desfazerExclusao).toHaveBeenCalledWith('casa-1', 'Mercado', 'Feira')
    expect(repo.salvarTetosSub).toHaveBeenCalledWith('casa-1', [{ grupo: 'Mercado', sub: 'Feira', teto: 90 }])
  })
  it('subcategoria de categoria excluída: pede para incluir a categoria antes', async () => {
    const repo = repoFalso()
    vi.mocked(repo.categoriaExcluida).mockResolvedValueOnce(true)
    const r = await incluirOrcamentoLinha(repo, { grupo: 'Mercado', sub: 'Feira', teto: 90 })
    expect(r).toMatchObject({ ok: false, erro: expect.stringContaining('Inclua a categoria antes') })
    expect(repo.salvarTetosSub).not.toHaveBeenCalled()
  })
  it('teto obrigatório e maior que zero, nome válido e acesso: sem isso, nada é gravado', async () => {
    const repo = repoFalso()
    expect((await incluirOrcamentoLinha(repo, { grupo: 'Pets', teto: '' })).ok).toBe(false)
    expect((await incluirOrcamentoLinha(repo, { grupo: 'Pets', teto: 0 })).ok).toBe(false)
    expect((await incluirOrcamentoLinha(repo, { grupo: '', teto: 10 })).ok).toBe(false)
    expect((await incluirOrcamentoLinha(repo, { grupo: 'Em processamento', teto: 10 })).ok).toBe(false)
    const sem = repoFalso(null)
    expect((await incluirOrcamentoLinha(sem, { grupo: 'Pets', teto: 10 })).ok).toBe(false)
    for (const r of [repo, sem]) {
      expect(r.criarCategoria).not.toHaveBeenCalled()
      expect(r.salvarTetosGrupo).not.toHaveBeenCalled()
    }
  })
  it('falha do banco vira mensagem amigável', async () => {
    const repo = repoFalso()
    vi.mocked(repo.criarCategoria).mockRejectedValueOnce(new Error('boom'))
    expect(await incluirOrcamentoLinha(repo, { grupo: 'Pets', teto: 10 })).toMatchObject({ ok: false })
  })
})
