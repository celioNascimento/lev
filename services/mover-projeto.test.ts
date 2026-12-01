import { describe, expect, it, vi } from 'vitest'
import { destinoDoProjeto, moverProjeto, previaMoverProjeto, resumoDaPreviaProjeto, type MoverProjetoRepo } from './mover-projeto'

const PROJETO = '11111111-1111-4111-8111-111111111111'
const casas = [
  { id: 'fam', tipo: 'familia' as const },
  { id: 'meu', tipo: 'pessoal' as const },
]
const dados = { itens: 3, previstos: 5, notas: 1, links: 2, gastos_desfeitos: 4 }

function repo(o: Partial<MoverProjetoRepo> = {}): MoverProjetoRepo {
  return {
    listarCasas: vi.fn(async () => casas),
    casaDoProjeto: vi.fn(async () => 'fam'),
    chamar: vi.fn(async () => ({ ok: true as const, dados })),
    ...o,
  }
}

describe('mover projeto de espaço', () => {
  it('a prévia chama o banco sem executar e traduz os números', async () => {
    const r = repo()
    const res = await previaMoverProjeto(r, { projetoId: PROJETO, destino: 'meu' })
    expect(r.chamar).toHaveBeenCalledWith(PROJETO, 'meu', false)
    expect(res).toEqual({ ok: true, executado: false, previa: { itens: 3, previstos: 5, notas: 1, links: 2, gastosDesfeitos: 4 } })
  })
  it('mover executa de verdade, para a casa do destino escolhido', async () => {
    const r = repo({ casaDoProjeto: vi.fn(async () => 'meu') })
    const res = await moverProjeto(r, { projetoId: PROJETO, destino: 'familia' })
    expect(r.chamar).toHaveBeenCalledWith(PROJETO, 'fam', true)
    expect(res.ok && res.executado).toBe(true)
  })
  it('aceita projeto parado em qualquer status (o serviço não filtra por situação)', async () => {
    const r = repo()
    expect((await moverProjeto(r, { projetoId: PROJETO, destino: 'meu' })).ok).toBe(true)
  })
  it('recusa projeto que não é da pessoa, sem chamar o banco', async () => {
    const r = repo({ casaDoProjeto: vi.fn(async () => 'casa-de-outro') })
    expect(await moverProjeto(r, { projetoId: PROJETO, destino: 'meu' })).toEqual({ ok: false, erro: 'Projeto não encontrado.' })
    const r2 = repo({ casaDoProjeto: vi.fn(async () => null) })
    expect(await moverProjeto(r2, { projetoId: PROJETO, destino: 'meu' })).toEqual({ ok: false, erro: 'Projeto não encontrado.' })
    expect(r.chamar).not.toHaveBeenCalled()
    expect(r2.chamar).not.toHaveBeenCalled()
  })
  it('recusa entrada inválida antes de consultar qualquer coisa', async () => {
    const r = repo()
    expect((await moverProjeto(r, { projetoId: 'x', destino: 'meu' })).ok).toBe(false)
    expect((await moverProjeto(r, { projetoId: PROJETO, destino: 'tudo' })).ok).toBe(false)
    expect(r.listarCasas).not.toHaveBeenCalled()
  })
  it('sem espaço pessoal, não adivinha o destino', async () => {
    const r = repo({ listarCasas: vi.fn(async () => [casas[0]]) })
    expect((await moverProjeto(r, { projetoId: PROJETO, destino: 'meu' })).ok).toBe(false)
    expect(r.chamar).not.toHaveBeenCalled()
  })
  it('repassa a mensagem do banco e esconde falha técnica', async () => {
    const msg = repo({ chamar: vi.fn(async () => ({ ok: false as const, erro: 'Este projeto já está neste espaço.' })) })
    expect(await moverProjeto(msg, { projetoId: PROJETO, destino: 'meu' })).toEqual({ ok: false, erro: 'Este projeto já está neste espaço.' })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const quebra = repo({ chamar: vi.fn(async () => { throw new Error('connection reset 10.0.0.1') }) })
    const res = await moverProjeto(quebra, { projetoId: PROJETO, destino: 'meu' })
    expect(res).toEqual({ ok: false, erro: 'Não foi possível mover agora. Tente de novo em instantes.' })
    spy.mockRestore()
  })
  it('o resumo avisa dos gastos que se desfazem, com quanto o projeto mostra gasto', () => {
    const p = { itens: 1, previstos: 0, notas: 0, links: 0, gastosDesfeitos: 2 }
    const linhas = resumoDaPreviaProjeto(p, 1500)
    expect(linhas[0]).toBe('1 item vai junto, com o previsto de cada mês, as notas e os links.')
    expect(linhas[1]).toMatch(/2 gastos reais ligados ao projeto serão desfeitos/)
    expect(linhas[1]).toMatch(/R\$\s?1\.500,00/)
  })
  it('o resumo não fala de gasto quando não há nenhum', () => {
    const linhas = resumoDaPreviaProjeto({ itens: 2, previstos: 0, notas: 0, links: 0, gastosDesfeitos: 0 })
    expect(linhas).toEqual(['2 itens vão junto, com o previsto de cada mês, as notas e os links.'])
  })
  it('o destino é sempre o outro espaço', () => {
    expect(destinoDoProjeto('meu')).toBe('familia')
    expect(destinoDoProjeto('familia')).toBe('meu')
  })
})
