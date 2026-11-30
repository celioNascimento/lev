import { describe, expect, it, vi } from 'vitest'
import { apagarItem, apagarProjeto, atualizarProjeto, criarItem, criarProjeto, MAX_ITENS_POR_PROJETO, removerPrevisto, salvarPrevisto, type ProjetosRepo } from './projetos'

const P = '11111111-1111-4111-8111-111111111111'
const I = '22222222-2222-4222-8222-222222222222'

function repo(o: Partial<ProjetosRepo> = {}): ProjetosRepo {
  return {
    obterCasaId: async () => 'casa',
    projetoVisivel: async () => true,
    itemVisivel: async () => true,
    nomesDosItens: async () => [],
    criarProjeto: vi.fn(async () => P),
    atualizarProjeto: vi.fn(async () => {}),
    apagarProjeto: vi.fn(async () => {}),
    criarItem: vi.fn(async () => I),
    apagarItem: vi.fn(async () => {}),
    salvarPrevisto: vi.fn(async () => {}),
    removerPrevisto: vi.fn(async () => {}),
    ...o,
  }
}

describe('criarProjeto', () => {
  it('grava o nome limpo, o tipo e a observação', async () => {
    const r = repo()
    expect(await criarProjeto(r, { nome: '  Reforma  do banheiro ', tipo: 'obra', observacao: ' ' })).toEqual({ ok: true })
    expect(r.criarProjeto).toHaveBeenCalledWith('casa', { nome: 'Reforma do banheiro', tipo: 'obra', observacao: null })
  })
  it('recusa nome vazio, tipo desconhecido e observação longa, sem gravar', async () => {
    const r = repo()
    expect((await criarProjeto(r, { nome: '', tipo: 'obra' })).ok).toBe(false)
    expect((await criarProjeto(r, { nome: 'A', tipo: 'casa' })).ok).toBe(false)
    expect((await criarProjeto(r, { nome: 'A', tipo: 'obra', observacao: 'x'.repeat(501) })).ok).toBe(false)
    expect(r.criarProjeto).not.toHaveBeenCalled()
  })
  it('recusa quem não é da casa e responde com erro amigável se o banco falhar', async () => {
    expect((await criarProjeto(repo({ obterCasaId: async () => null }), { nome: 'A', tipo: 'obra' })).ok).toBe(false)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const ruim = repo({ criarProjeto: async () => { throw new Error('boom') } })
    expect(await criarProjeto(ruim, { nome: 'A', tipo: 'obra' })).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
  })
})

describe('atualizarProjeto e apagarProjeto', () => {
  it('atualiza nome, situação e observação de um projeto visível', async () => {
    const r = repo()
    expect(await atualizarProjeto(r, { id: P, nome: ' Obra ', status: 'andando', observacao: 'nota' })).toEqual({ ok: true })
    expect(r.atualizarProjeto).toHaveBeenCalledWith(P, { nome: 'Obra', status: 'andando', observacao: 'nota' })
  })
  it('recusa id ruim, situação inválida e projeto que a pessoa não enxerga', async () => {
    const r = repo({ projetoVisivel: async () => false })
    expect((await atualizarProjeto(r, { id: 'x', nome: 'A', status: 'andando' })).ok).toBe(false)
    expect((await atualizarProjeto(r, { id: P, nome: 'A', status: 'parado' })).ok).toBe(false)
    expect((await atualizarProjeto(r, { id: P, nome: 'A', status: 'andando' })).ok).toBe(false)
    expect(r.atualizarProjeto).not.toHaveBeenCalled()
  })
  it('apaga só projeto visível', async () => {
    const r = repo()
    expect(await apagarProjeto(r, P)).toEqual({ ok: true })
    expect(r.apagarProjeto).toHaveBeenCalledWith(P)
    const r2 = repo({ projetoVisivel: async () => false })
    expect((await apagarProjeto(r2, P)).ok).toBe(false)
    expect(r2.apagarProjeto).not.toHaveBeenCalled()
    expect((await apagarProjeto(repo(), 'x')).ok).toBe(false)
  })
})

describe('criarItem', () => {
  it('cria o item com o nome limpo', async () => {
    const r = repo()
    expect(await criarItem(r, { projetoId: P, nome: '  Pintura ' })).toEqual({ ok: true })
    expect(r.criarItem).toHaveBeenCalledWith('casa', P, 'Pintura')
  })
  it('recusa nome repetido (sem ligar para acento ou maiúscula) e vazio', async () => {
    const r = repo({ nomesDosItens: async () => ['Pintura', 'Ação'] })
    expect((await criarItem(r, { projetoId: P, nome: 'pintura' })).ok).toBe(false)
    expect((await criarItem(r, { projetoId: P, nome: 'ACAO' })).ok).toBe(false)
    expect((await criarItem(r, { projetoId: P, nome: ' ' })).ok).toBe(false)
    expect(r.criarItem).not.toHaveBeenCalled()
  })
  it('respeita o limite de itens e o projeto que não é da pessoa', async () => {
    const cheio = repo({ nomesDosItens: async () => Array.from({ length: MAX_ITENS_POR_PROJETO }, (_, i) => `Item ${i}`) })
    expect((await criarItem(cheio, { projetoId: P, nome: 'Novo' })).ok).toBe(false)
    const alheio = repo({ projetoVisivel: async () => false })
    expect((await criarItem(alheio, { projetoId: P, nome: 'Novo' })).ok).toBe(false)
    expect(alheio.criarItem).not.toHaveBeenCalled()
  })
  it('apaga só item visível', async () => {
    const r = repo()
    expect(await apagarItem(r, I)).toEqual({ ok: true })
    const r2 = repo({ itemVisivel: async () => false })
    expect((await apagarItem(r2, I)).ok).toBe(false)
    expect(r2.apagarItem).not.toHaveBeenCalled()
  })
})

describe('previsto por mês', () => {
  it('aceita valor no formato brasileiro e grava com 2 casas', async () => {
    const r = repo()
    expect(await salvarPrevisto(r, { itemId: I, mes: '2027-03', valor: '1.250,50' })).toEqual({ ok: true })
    expect(r.salvarPrevisto).toHaveBeenCalledWith('casa', I, '2027-03', 1250.5)
  })
  it('recusa valor zero ou negativo, mês inválido e item que não é da pessoa', async () => {
    const r = repo()
    expect((await salvarPrevisto(r, { itemId: I, mes: '2027-03', valor: 0 })).ok).toBe(false)
    expect((await salvarPrevisto(r, { itemId: I, mes: '2027-03', valor: -5 })).ok).toBe(false)
    expect((await salvarPrevisto(r, { itemId: I, mes: '2027-13', valor: 10 })).ok).toBe(false)
    expect((await salvarPrevisto(repo({ itemVisivel: async () => false }), { itemId: I, mes: '2027-03', valor: 10 })).ok).toBe(false)
    expect(r.salvarPrevisto).not.toHaveBeenCalled()
  })
  it('remove o previsto de um mês de item visível', async () => {
    const r = repo()
    expect(await removerPrevisto(r, { itemId: I, mes: '2027-03' })).toEqual({ ok: true })
    expect(r.removerPrevisto).toHaveBeenCalledWith(I, '2027-03')
    expect((await removerPrevisto(repo({ itemVisivel: async () => false }), { itemId: I, mes: '2027-03' })).ok).toBe(false)
    expect((await removerPrevisto(r, { itemId: I, mes: 'ruim' })).ok).toBe(false)
  })
})
