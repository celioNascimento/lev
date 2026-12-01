import { describe, expect, it, vi } from 'vitest'
import { moverConta, previaMoverConta, resumoDaPrevia, type MoverEspacoRepo } from './mover-espaco'

const CONTA = '11111111-1111-4111-8111-111111111111'
const casas = [
  { id: 'fam', tipo: 'familia' as const },
  { id: 'meu', tipo: 'pessoal' as const },
]
const dados = { movimentacoes: 3, tags_desfeitas: 1, gastos_projeto_desfeitos: 0, pagamentos_desligados: 2, regras_copiadas: 1, categorias_copiadas: 0 }

function repo(o: Partial<MoverEspacoRepo> = {}): MoverEspacoRepo {
  return {
    listarCasas: vi.fn(async () => casas),
    casaDaConta: vi.fn(async () => 'fam'),
    chamar: vi.fn(async () => ({ ok: true as const, dados })),
    ...o,
  }
}

describe('mover conta de espaço', () => {
  it('a prévia chama o banco sem executar e traduz os números', async () => {
    const r = repo()
    const res = await previaMoverConta(r, { contaId: CONTA, destino: 'meu' })
    expect(r.chamar).toHaveBeenCalledWith(CONTA, 'meu', false)
    expect(res).toEqual({ ok: true, executado: false, previa: { movimentacoes: 3, tagsDesfeitas: 1, gastosProjetoDesfeitos: 0, pagamentosDesligados: 2, regrasCopiadas: 1, categoriasCopiadas: 0 } })
  })
  it('mover executa de verdade, para a casa do destino escolhido', async () => {
    const r = repo({ casaDaConta: vi.fn(async () => 'meu') })
    const res = await moverConta(r, { contaId: CONTA, destino: 'familia' })
    expect(r.chamar).toHaveBeenCalledWith(CONTA, 'fam', true)
    expect(res.ok && res.executado).toBe(true)
  })
  it('recusa conta que não é da pessoa, sem chamar o banco', async () => {
    const r = repo({ casaDaConta: vi.fn(async () => 'casa-de-outro') })
    expect(await moverConta(r, { contaId: CONTA, destino: 'meu' })).toEqual({ ok: false, erro: 'Conta não encontrada.' })
    const r2 = repo({ casaDaConta: vi.fn(async () => null) })
    expect(await moverConta(r2, { contaId: CONTA, destino: 'meu' })).toEqual({ ok: false, erro: 'Conta não encontrada.' })
    expect(r.chamar).not.toHaveBeenCalled()
    expect(r2.chamar).not.toHaveBeenCalled()
  })
  it('recusa entrada inválida', async () => {
    const r = repo()
    expect((await moverConta(r, { contaId: 'x', destino: 'meu' })).ok).toBe(false)
    expect((await moverConta(r, { contaId: CONTA, destino: 'tudo' })).ok).toBe(false)
    expect(r.listarCasas).not.toHaveBeenCalled()
  })
  it('sem espaço pessoal, não adivinha o destino', async () => {
    const r = repo({ listarCasas: vi.fn(async () => [casas[0]]) })
    expect((await moverConta(r, { contaId: CONTA, destino: 'meu' })).ok).toBe(false)
    expect(r.chamar).not.toHaveBeenCalled()
  })
  it('repassa a mensagem do banco e esconde falha técnica', async () => {
    const msg = repo({ chamar: vi.fn(async () => ({ ok: false as const, erro: 'Esta conta já está neste espaço.' })) })
    expect(await moverConta(msg, { contaId: CONTA, destino: 'meu' })).toEqual({ ok: false, erro: 'Esta conta já está neste espaço.' })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const quebra = repo({ chamar: vi.fn(async () => { throw new Error('connection reset 10.0.0.1') }) })
    const res = await moverConta(quebra, { contaId: CONTA, destino: 'meu' })
    expect(res).toEqual({ ok: false, erro: 'Não foi possível mover agora. Tente de novo em instantes.' })
    spy.mockRestore()
  })
  it('o resumo só fala do que muda', () => {
    const linhas = resumoDaPrevia({ movimentacoes: 1, tagsDesfeitas: 0, gastosProjetoDesfeitos: 2, pagamentosDesligados: 0, regrasCopiadas: 0, categoriasCopiadas: 0 })
    expect(linhas).toEqual(['1 movimentação vai junto com a conta.', '2 gastos saem dos projetos.'])
  })
})
