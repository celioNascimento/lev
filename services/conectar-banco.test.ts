import { describe, expect, it, vi } from 'vitest'
import { guardarConexao, pedirTokenConexao, type ConectarBancoDeps } from './conectar-banco'

const ID = 'e062ab2b-9006-45e8-b689-defabba53647'
type Falso = { [K in keyof ConectarBancoDeps]: ReturnType<typeof vi.fn> }

function deps(o: Partial<{ [K in keyof ConectarBancoDeps]: unknown }> = {}): ConectarBancoDeps & Falso {
  return {
    obterCasaId: vi.fn(async () => 'casa'),
    criarToken: vi.fn(async () => 'token-curto'),
    buscarItem: vi.fn(async () => ({ id: ID, status: 'UPDATED', consentExpiresAt: '2027-11-29T00:00:00Z', connector: { id: 200, name: 'MeuPluggy' } })),
    salvarConexao: vi.fn(async () => ({ id: 'x' })),
    ...o,
  } as never
}

describe('pedirTokenConexao', () => {
  it('devolve o token curto para quem é da casa', async () => {
    expect(await pedirTokenConexao(deps())).toEqual({ ok: true, token: 'token-curto' })
  })
  it('sem acesso à casa, nem pede o token ao Pluggy', async () => {
    const d = deps({ obterCasaId: vi.fn(async () => null) })
    expect((await pedirTokenConexao(d)).ok).toBe(false)
    expect(d.criarToken).not.toHaveBeenCalled()
  })
  it('falha do Pluggy vira mensagem em português, sem vazar detalhe', async () => {
    const d = deps({ criarToken: vi.fn(async () => { throw new Error('segredo-interno') }) })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await pedirTokenConexao(d)
    spy.mockRestore()
    expect(r.ok).toBe(false)
    expect(JSON.stringify(r)).not.toContain('segredo-interno')
  })
})

describe('guardarConexao', () => {
  it('confere o item no Pluggy e guarda com o nome do banco, o status e a validade', async () => {
    const d = deps()
    expect(await guardarConexao(d, { itemId: ID })).toEqual({ ok: true })
    expect(d.buscarItem).toHaveBeenCalledWith(ID)
    expect(d.salvarConexao).toHaveBeenCalledWith('casa', { pluggyItemId: ID, apelido: 'MeuPluggy', status: 'UPDATED', autorizacaoExpiraEm: '2027-11-29T00:00:00Z' })
  })
  it('recusa id que não é uuid, sem chamar ninguém', async () => {
    for (const itemId of ['', 'x', 42, null, '../etc']) {
      const d = deps()
      expect((await guardarConexao(d, { itemId })).ok).toBe(false)
      expect(d.buscarItem).not.toHaveBeenCalled()
      expect(d.salvarConexao).not.toHaveBeenCalled()
    }
  })
  it('sem acesso à casa não guarda nada', async () => {
    const d = deps({ obterCasaId: vi.fn(async () => null) })
    expect((await guardarConexao(d, { itemId: ID })).ok).toBe(false)
    expect(d.buscarItem).not.toHaveBeenCalled()
    expect(d.salvarConexao).not.toHaveBeenCalled()
  })
  it('id que o Pluggy não conhece (ou de outra aplicação) não é guardado', async () => {
    const d = deps({ buscarItem: vi.fn(async () => { throw new Error('404') }) })
    const r = await guardarConexao(d, { itemId: ID })
    expect(r).toEqual({ ok: false, erro: 'Não consegui confirmar essa conexão no Pluggy. Tente de novo.' })
    expect(d.salvarConexao).not.toHaveBeenCalled()
  })
  it('conexão que não é do Meu Pluggy não é guardada', async () => {
    const d = deps({ buscarItem: vi.fn(async () => ({ id: ID, status: 'UPDATED', connector: { id: 201, name: 'Nubank' } })) })
    const r = await guardarConexao(d, { itemId: ID })
    expect(r.ok).toBe(false)
    expect(d.salvarConexao).not.toHaveBeenCalled()
  })
  it('sem nome do banco, usa "Meu Pluggy" como apelido; guardar duas vezes é seguro (o repositório faz upsert)', async () => {
    const d = deps({ buscarItem: vi.fn(async () => ({ id: ID, status: 'UPDATING', connector: { id: 200, name: '  ' } })) })
    await guardarConexao(d, { itemId: ID })
    expect(d.salvarConexao).toHaveBeenCalledWith('casa', expect.objectContaining({ apelido: 'Meu Pluggy', autorizacaoExpiraEm: null }))
  })
  it('falha ao gravar vira mensagem em português, sem vazar detalhe', async () => {
    const d = deps({ salvarConexao: vi.fn(async () => { throw new Error('segredo-interno') }) })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await guardarConexao(d, { itemId: ID })
    spy.mockRestore()
    expect(r.ok).toBe(false)
    expect(JSON.stringify(r)).not.toContain('segredo-interno')
  })
})
