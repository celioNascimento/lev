import { describe, expect, it, vi } from 'vitest'
import { guardarItemId, removerConexaoVazia, type ItemManualDeps } from './item-manual'
import { ErroPluggy } from './pluggy/cliente'

const ID = 'e062ab2b-9006-45e8-b689-defabba53647'
const CONEXAO = '11111111-2222-3333-4444-555555555555'

function deps(o: Partial<ItemManualDeps> = {}) {
  return {
    obterCasaId: vi.fn(async () => 'casa'),
    buscarItem: vi.fn(async () => ({ id: ID, status: 'UPDATED', consentExpiresAt: '2027-11-29T00:00:00Z', connector: { id: 200, name: 'MeuPluggy' } })),
    salvarConexao: vi.fn(async () => ({ id: 'x', leituraAnterior: null as string | null })),
    registrarConsentimento: vi.fn(async () => {}),
    removerSeNuncaCarregou: vi.fn(async () => 'removida' as const),
    itemIdsDaVercel: vi.fn(() => ['id-da-vercel']),
    ...o,
  } satisfies ItemManualDeps
}

describe('guardarItemId: consentimento do Open Finance', () => {
  it('sem marcar a autorização, não fala com o banco nem com o Pluggy', async () => {
    for (const aceite of [false, undefined, 'true', 1]) {
      const d = deps()
      const r = await guardarItemId(d, { itemId: ID, aceite })
      expect(r).toEqual({ ok: false, erro: expect.stringContaining('autoriza') })
      expect(d.obterCasaId).not.toHaveBeenCalled()
      expect(d.buscarItem).not.toHaveBeenCalled()
      expect(d.salvarConexao).not.toHaveBeenCalled()
    }
  })
  it('registra o consentimento da conexão que acabou de guardar', async () => {
    const d = deps({ salvarConexao: vi.fn(async () => ({ id: CONEXAO, leituraAnterior: null })) })
    expect(await guardarItemId(d, { itemId: ID, aceite: true })).toEqual({ ok: true })
    expect(d.registrarConsentimento).toHaveBeenCalledWith(CONEXAO)
  })
  it('falha ao registrar em conexão NOVA: remove a conexão antes de qualquer leitura e avisa', async () => {
    const d = deps({ salvarConexao: vi.fn(async () => ({ id: CONEXAO, leituraAnterior: null })), registrarConsentimento: vi.fn(async () => { throw new Error('x') }) })
    const r = await guardarItemId(d, { itemId: ID, aceite: true })
    expect(r.ok).toBe(false)
    expect(d.removerSeNuncaCarregou).toHaveBeenCalledWith('casa', CONEXAO, ['id-da-vercel'])
  })
  it('falha ao registrar em conexão que JÁ existia: não remove nada', async () => {
    const d = deps({ salvarConexao: vi.fn(async () => ({ id: CONEXAO, leituraAnterior: '2026-12-01T10:00:00Z' })), registrarConsentimento: vi.fn(async () => { throw new Error('x') }) })
    expect((await guardarItemId(d, { itemId: ID, aceite: true })).ok).toBe(false)
    expect(d.removerSeNuncaCarregou).not.toHaveBeenCalled()
  })
})

describe('guardarItemId', () => {
  it('confere o item no Pluggy e guarda (aceita espaços em volta)', async () => {
    const d = deps()
    expect(await guardarItemId(d, { itemId: `  ${ID}\n`, aceite: true })).toEqual({ ok: true })
    expect(d.buscarItem).toHaveBeenCalledWith(ID)
    expect(d.salvarConexao).toHaveBeenCalledWith('casa', { pluggyItemId: ID, apelido: 'MeuPluggy', status: 'UPDATED', autorizacaoExpiraEm: '2027-11-29T00:00:00Z' })
  })

  it('aceita o endereço inteiro da página do dashboard e usa só o itemId dele', async () => {
    const d = deps()
    expect(await guardarItemId(d, { itemId: `https://dashboard.pluggy.ai/applications/x/demo?itemId=${ID}`, aceite: true })).toEqual({ ok: true })
    expect(d.buscarItem).toHaveBeenCalledWith(ID)
  })

  it('id que não é uuid: recusa sem falar com o Pluggy nem com o banco', async () => {
    const d = deps()
    for (const itemId of ['', 'abc', 42, null, `${ID}; drop`]) expect((await guardarItemId(d, { itemId, aceite: true })).ok).toBe(false)
    expect(d.obterCasaId).not.toHaveBeenCalled()
    expect(d.buscarItem).not.toHaveBeenCalled()
  })

  it('sem acesso à casa, não consulta o Pluggy', async () => {
    const d = deps({ obterCasaId: vi.fn(async () => null) })
    expect((await guardarItemId(d, { itemId: ID, aceite: true })).ok).toBe(false)
    expect(d.buscarItem).not.toHaveBeenCalled()
    expect(d.salvarConexao).not.toHaveBeenCalled()
  })

  it('Pluggy não conhece o id (404): mensagem clara e nada é guardado', async () => {
    const d = deps({ buscarItem: vi.fn(async () => { throw new ErroPluggy('x', 404) }) })
    const r = await guardarItemId(d, { itemId: ID, aceite: true })
    expect(r).toEqual({ ok: false, erro: 'Não encontrei esse Item ID no Pluggy. Confira se copiou inteiro.' })
    expect(d.salvarConexao).not.toHaveBeenCalled()
  })

  it('falha de rede ou do Pluggy: mensagem diferente de id errado', async () => {
    const d = deps({ buscarItem: vi.fn(async () => { throw new ErroPluggy('x', 0) }) })
    const r = await guardarItemId(d, { itemId: ID, aceite: true })
    expect(r.ok === false && r.erro).toMatch(/falar com o Pluggy/)
    expect(d.salvarConexao).not.toHaveBeenCalled()
  })

  it('erro do banco vira mensagem simples, sem vazar detalhe', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const d = deps({ salvarConexao: vi.fn(async () => { throw new Error('segredo-interno') }) })
    const r = await guardarItemId(d, { itemId: ID, aceite: true })
    spy.mockRestore()
    expect(r.ok).toBe(false)
    expect(JSON.stringify(r)).not.toContain('segredo-interno')
  })

  it('sem nome do conector, usa "Meu Pluggy" como apelido', async () => {
    const d = deps({ buscarItem: vi.fn(async () => ({ id: ID, status: 'UPDATING' })) })
    await guardarItemId(d, { itemId: ID, aceite: true })
    expect(d.salvarConexao).toHaveBeenCalledWith('casa', expect.objectContaining({ apelido: 'Meu Pluggy', autorizacaoExpiraEm: null }))
  })
})

describe('removerConexaoVazia', () => {
  it('remove e passa ao banco os ids protegidos da Vercel', async () => {
    const d = deps()
    expect(await removerConexaoVazia(d, { conexaoId: CONEXAO })).toEqual({ ok: true })
    expect(d.removerSeNuncaCarregou).toHaveBeenCalledWith('casa', CONEXAO, ['id-da-vercel'])
  })

  it('recusa id inválido e sem acesso, sem tocar no banco', async () => {
    const d = deps()
    expect((await removerConexaoVazia(d, { conexaoId: 'x' })).ok).toBe(false)
    const sem = deps({ obterCasaId: vi.fn(async () => null) })
    expect((await removerConexaoVazia(sem, { conexaoId: CONEXAO })).ok).toBe(false)
    expect(d.removerSeNuncaCarregou).not.toHaveBeenCalled()
    expect(sem.removerSeNuncaCarregou).not.toHaveBeenCalled()
  })

  it.each([
    ['ja_carregou', /já carregou dados/],
    ['protegida', /configurações do Levia/],
    ['nao_encontrada', /não encontrada/],
  ] as const)('resultado %s vira mensagem própria', async (resultado, texto) => {
    const d = deps({ removerSeNuncaCarregou: vi.fn(async () => resultado) })
    const r = await removerConexaoVazia(d, { conexaoId: CONEXAO })
    expect(r.ok).toBe(false)
    expect(r.ok === false && r.erro).toMatch(texto)
  })
})
