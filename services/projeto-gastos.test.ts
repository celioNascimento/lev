import { describe, expect, it, vi } from 'vitest'
import { desmarcarGastoProjeto, marcarGastoProjeto, type MarcaGasto, type ProjetoGastosRepo } from './projeto-gastos'

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const TX = U(1), PROJ = U(2), ITEM = U(3), CONTA = U(4)

function repoFalso(o: Partial<{ casa: string | null; tx: Awaited<ReturnType<ProjetoGastosRepo['transacao']>>; projeto: boolean; item: boolean; propria: MarcaGasto | null; daChave: MarcaGasto | null; deVeiculo: boolean }> = {}) {
  const s = { casa: 'casa', tx: { descricao: 'Loja Piso 2/5', valor: -100, contaId: CONTA, contaTipo: 'CREDIT' as const, parcela: null }, projeto: true, item: true, propria: null as MarcaGasto | null, daChave: null as MarcaGasto | null, deVeiculo: false, ...o }
  const repo = {
    obterCasaId: vi.fn(async () => s.casa),
    transacao: vi.fn(async () => s.tx),
    projetoExiste: vi.fn(async () => s.projeto),
    itemDoProjeto: vi.fn(async () => s.item),
    ehDeVeiculo: vi.fn(async () => s.deVeiculo),
    marcaDaTransacao: vi.fn(async () => s.propria),
    marcaDaChave: vi.fn(async () => s.daChave),
    criarMarca: vi.fn(async () => {}),
    atualizarMarca: vi.fn(async () => {}),
    apagarMarca: vi.fn(async () => {}),
  }
  return repo satisfies ProjetoGastosRepo
}

describe('marcarGastoProjeto', () => {
  it('recusa compra que já é de um veículo', async () => {
    const r = repoFalso({ deVeiculo: true })
    const res = await marcarGastoProjeto(r, { transacaoId: TX, projetoId: PROJ })
    expect(res).toEqual({ ok: false, erro: expect.stringContaining('veículo') })
    expect(r.criarMarca).not.toHaveBeenCalled()
  })
  it('marca uma compra, sem item', async () => {
    const r = repoFalso()
    expect(await marcarGastoProjeto(r, { transacaoId: TX, projetoId: PROJ })).toEqual({ ok: true })
    expect(r.criarMarca).toHaveBeenCalledWith({ casaId: 'casa', projetoId: PROJ, itemId: null, transacaoId: TX })
  })
  it('marca com item do mesmo projeto', async () => {
    const r = repoFalso()
    await marcarGastoProjeto(r, { transacaoId: TX, projetoId: PROJ, itemId: ITEM })
    expect(r.itemDoProjeto).toHaveBeenCalledWith(ITEM, PROJ)
    expect(r.criarMarca).toHaveBeenCalledWith(expect.objectContaining({ itemId: ITEM }))
  })
  it('recusa item de outro projeto', async () => {
    const r = repoFalso({ item: false })
    expect(await marcarGastoProjeto(r, { transacaoId: TX, projetoId: PROJ, itemId: ITEM })).toEqual({ ok: false, erro: 'Esse item não é deste projeto.' })
    expect(r.criarMarca).not.toHaveBeenCalled()
  })
  it('marcar de novo atualiza a marca existente (sem criar outra)', async () => {
    const r = repoFalso({ propria: { id: 'm1', projetoId: U(9), itemId: null } })
    await marcarGastoProjeto(r, { transacaoId: TX, projetoId: PROJ, itemId: ITEM })
    expect(r.atualizarMarca).toHaveBeenCalledWith('m1', PROJ, ITEM)
    expect(r.criarMarca).not.toHaveBeenCalled()
  })
  it('todas as parcelas: grava a chave da compra e tira a marca própria desta parcela', async () => {
    const r = repoFalso({ propria: { id: 'm1', projetoId: PROJ, itemId: null } })
    await marcarGastoProjeto(r, { transacaoId: TX, projetoId: PROJ, todasParcelas: true })
    expect(r.apagarMarca).toHaveBeenCalledWith('m1')
    expect(r.criarMarca).toHaveBeenCalledWith({ casaId: 'casa', projetoId: PROJ, itemId: null, chave: `loja piso|5|${CONTA}` })
  })
  it('todas as parcelas numa compra que não é parcelada: recusa', async () => {
    const r = repoFalso({ tx: { descricao: 'Mercado', valor: -10, contaId: CONTA, contaTipo: 'CREDIT', parcela: null } })
    expect(await marcarGastoProjeto(r, { transacaoId: TX, projetoId: PROJ, todasParcelas: true })).toEqual({ ok: false, erro: 'Essa compra não é parcelada.' })
  })
  it('entrada na conta corrente não é compra', async () => {
    const r = repoFalso({ tx: { descricao: 'Salário', valor: 5000, contaId: CONTA, contaTipo: 'BANK', parcela: null } })
    expect((await marcarGastoProjeto(r, { transacaoId: TX, projetoId: PROJ })).ok).toBe(false)
  })
  it('sem acesso à casa, não grava nada', async () => {
    const r = repoFalso({ casa: null })
    expect((await marcarGastoProjeto(r, { transacaoId: TX, projetoId: PROJ })).ok).toBe(false)
    expect(r.criarMarca).not.toHaveBeenCalled()
  })
  it('ids inválidos e projeto inexistente', async () => {
    const r = repoFalso({ projeto: false })
    expect((await marcarGastoProjeto(r, { transacaoId: 'x', projetoId: PROJ })).ok).toBe(false)
    expect((await marcarGastoProjeto(r, { transacaoId: TX, projetoId: 'x' })).ok).toBe(false)
    expect(await marcarGastoProjeto(r, { transacaoId: TX, projetoId: PROJ })).toEqual({ ok: false, erro: 'Projeto não encontrado.' })
  })
  it('erro do banco vira mensagem amigável', async () => {
    const r = repoFalso()
    r.criarMarca.mockRejectedValueOnce(new Error('boom'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await marcarGastoProjeto(r, { transacaoId: TX, projetoId: PROJ })).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
  })
})

describe('desmarcarGastoProjeto', () => {
  it('apaga a marca própria e a da compra parcelada', async () => {
    const r = repoFalso({ propria: { id: 'm1', projetoId: PROJ, itemId: null }, daChave: { id: 'm2', projetoId: PROJ, itemId: null } })
    expect(await desmarcarGastoProjeto(r, { transacaoId: TX })).toEqual({ ok: true })
    expect(r.apagarMarca).toHaveBeenCalledWith('m1')
    expect(r.apagarMarca).toHaveBeenCalledWith('m2')
  })
  it('sem marca, não faz nada e dá certo', async () => {
    const r = repoFalso()
    expect(await desmarcarGastoProjeto(r, { transacaoId: TX })).toEqual({ ok: true })
    expect(r.apagarMarca).not.toHaveBeenCalled()
  })
})
