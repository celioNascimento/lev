import { describe, expect, it, vi } from 'vitest'
import type { RegistroKm } from '@/lib/veiculos/km'
import type { ManualRepo } from './manual'
import { completarAbastecimento, desmarcarCompraVeiculo, lancarGastoVeiculo, marcarCompraVeiculo, registrarAbastecimentoPago, type MarcaGasto, type VeiculoGastosRepo } from './veiculo-gastos'
import type { VeiculoKmRepo } from './veiculo-km'

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const TX = U(1), VEIC = U(2), CONTA = U(4), GASTO = U(5), MANUAL = U(6)
const HOJE = '2026-12-04'

type Estado = Partial<{ casa: string | null; tx: Awaited<ReturnType<VeiculoGastosRepo['transacao']>>; veiculo: { apelido: string; arquivado: boolean } | null; deProjeto: boolean; propria: MarcaGasto | null; daChave: MarcaGasto | null; ligado: boolean; gasto: Awaited<ReturnType<VeiculoGastosRepo['gasto']>> }>

function repoFalso(o: Estado = {}) {
  const s = { casa: 'casa' as string | null, tx: { descricao: 'Posto Shell', valor: -200, contaId: CONTA, contaTipo: 'CREDIT' as const, parcela: null }, veiculo: { apelido: 'Argo', arquivado: false } as { apelido: string; arquivado: boolean } | null, deProjeto: false, propria: null as MarcaGasto | null, daChave: null as MarcaGasto | null, ligado: false, gasto: { id: GASTO, veiculoId: VEIC, tipo: 'combustivel' as const, transacaoId: TX } as Awaited<ReturnType<VeiculoGastosRepo['gasto']>>, ...o }
  const repo = {
    obterCasaId: vi.fn(async () => s.casa),
    veiculo: vi.fn(async () => s.veiculo),
    transacao: vi.fn(async () => s.tx),
    ehDeProjeto: vi.fn(async () => s.deProjeto),
    marcaDaTransacao: vi.fn(async () => s.propria),
    marcaDaChave: vi.fn(async () => s.daChave),
    gasto: vi.fn(async () => s.gasto),
    abastecimentoLigado: vi.fn(async () => s.ligado),
    criarMarca: vi.fn(async () => GASTO),
    atualizarMarca: vi.fn(async () => {}),
    apagarMarca: vi.fn(async () => {}),
    contaDinheiro: vi.fn(async () => CONTA),
  }
  return repo satisfies VeiculoGastosRepo
}

function manualFalso(o: Partial<Record<'criarLancamento' | 'salvarRegraTransacao' | 'apagarRegraTransacao' | 'apagarLancamento', unknown>> = {}) {
  const m = {
    criarLancamento: vi.fn(async () => MANUAL),
    salvarRegraTransacao: vi.fn(async () => {}),
    apagarRegraTransacao: vi.fn(async () => {}),
    apagarLancamento: vi.fn(async () => {}),
    ...o,
  }
  return m as typeof m & ManualRepo
}

const registros: RegistroKm[] = [{ id: U(8), origem: 'leitura', data: '2026-11-01', km: 45000 }]
function kmFalso(o: Partial<VeiculoKmRepo> = {}) {
  return {
    obterCasaId: async () => 'casa',
    veiculoDaPessoa: async () => ({ casaId: 'casa-do-veiculo', combustivel: 'flex' as const }),
    registrosKm: async () => registros,
    criarLeitura: vi.fn(async () => {}),
    apagarLeitura: vi.fn(async () => {}),
    criarAbastecimento: vi.fn(async () => {}),
    atualizarAbastecimento: vi.fn(async () => {}),
    apagarAbastecimento: vi.fn(async () => {}),
    ...o,
  } as VeiculoKmRepo & { criarAbastecimento: ReturnType<typeof vi.fn> }
}

describe('marcarCompraVeiculo', () => {
  const e = { transacaoId: TX, veiculoId: VEIC, tipo: 'combustivel' }
  it('marca uma compra, com o tipo e fora da média falso por padrão', async () => {
    const r = repoFalso()
    expect(await marcarCompraVeiculo(r, e)).toEqual({ ok: true })
    expect(r.criarMarca).toHaveBeenCalledWith({ casaId: 'casa', veiculoId: VEIC, tipo: 'combustivel', foraDaMedia: false, transacaoId: TX })
  })
  it('recusa compra que já é de um projeto', async () => {
    const r = repoFalso({ deProjeto: true })
    const res = await marcarCompraVeiculo(r, e)
    expect(res).toEqual({ ok: false, erro: expect.stringContaining('projeto') })
    expect(r.criarMarca).not.toHaveBeenCalled()
  })
  it('recusa tipo inválido, id inválido, sem acesso, veículo alheio e entrada na conta', async () => {
    expect((await marcarCompraVeiculo(repoFalso(), { ...e, tipo: 'foguete' })).ok).toBe(false)
    expect((await marcarCompraVeiculo(repoFalso(), { ...e, transacaoId: 'x' })).ok).toBe(false)
    expect((await marcarCompraVeiculo(repoFalso({ casa: null }), e)).ok).toBe(false)
    expect((await marcarCompraVeiculo(repoFalso({ veiculo: null }), e)).ok).toBe(false)
    expect((await marcarCompraVeiculo(repoFalso({ tx: { descricao: 'Pix', valor: 50, contaId: CONTA, contaTipo: 'BANK', parcela: null } }), e)).ok).toBe(false)
  })
  it('veículo arquivado não recebe compra nova', async () => {
    expect((await marcarCompraVeiculo(repoFalso({ veiculo: { apelido: 'Argo', arquivado: true } }), e)).ok).toBe(false)
  })
  it('marcar de novo atualiza em vez de criar', async () => {
    const r = repoFalso({ propria: { id: GASTO, veiculoId: VEIC, tipo: 'combustivel', foraDaMedia: false } })
    await marcarCompraVeiculo(r, { ...e, tipo: 'lavagem', foraDaMedia: true })
    expect(r.atualizarMarca).toHaveBeenCalledWith(GASTO, { veiculoId: VEIC, tipo: 'lavagem', foraDaMedia: true })
    expect(r.criarMarca).not.toHaveBeenCalled()
  })
  it('não deixa trocar o tipo de um gasto já ligado a um abastecimento', async () => {
    const r = repoFalso({ propria: { id: GASTO, veiculoId: VEIC, tipo: 'combustivel', foraDaMedia: false }, ligado: true })
    const res = await marcarCompraVeiculo(r, { ...e, tipo: 'lavagem' })
    expect(res.ok).toBe(false)
    expect(r.atualizarMarca).not.toHaveBeenCalled()
  })
  it('parcelada com "todas as parcelas" cria a marca pela chave e some com a própria', async () => {
    const r = repoFalso({ tx: { descricao: 'Oficina 2/5', valor: -100, contaId: CONTA, contaTipo: 'CREDIT', parcela: null }, propria: { id: U(9), veiculoId: VEIC, tipo: 'manutencao', foraDaMedia: false } })
    expect(await marcarCompraVeiculo(r, { ...e, tipo: 'manutencao', todasParcelas: true })).toEqual({ ok: true })
    expect(r.apagarMarca).toHaveBeenCalledWith(U(9))
    expect(r.criarMarca).toHaveBeenCalledWith(expect.objectContaining({ chave: expect.stringContaining('oficina') }))
  })
  it('"todas as parcelas" em compra à vista é recusado', async () => {
    expect((await marcarCompraVeiculo(repoFalso(), { ...e, todasParcelas: true })).ok).toBe(false)
  })
})

describe('desmarcarCompraVeiculo', () => {
  it('apaga a marca própria e a da compra parcelada', async () => {
    const r = repoFalso({ tx: { descricao: 'Oficina 2/5', valor: -100, contaId: CONTA, contaTipo: 'CREDIT', parcela: null }, propria: { id: U(9), veiculoId: VEIC, tipo: 'manutencao', foraDaMedia: false } })
    r.marcaDaChave.mockResolvedValue({ id: U(10), veiculoId: VEIC, tipo: 'manutencao', foraDaMedia: false })
    expect(await desmarcarCompraVeiculo(r, { transacaoId: TX })).toEqual({ ok: true })
    expect(r.apagarMarca).toHaveBeenCalledTimes(2)
  })
})

describe('lancarGastoVeiculo', () => {
  const e = { veiculoId: VEIC, tipo: 'manutencao', valor: '250,00', data: '2026-12-01' }
  it('cria o lançamento manual, categoriza em Carro e transporte e marca como do veículo', async () => {
    const r = repoFalso(); const m = manualFalso()
    expect(await lancarGastoVeiculo(r, m, e, HOJE)).toEqual({ ok: true })
    expect(m.criarLancamento).toHaveBeenCalledWith('casa', expect.objectContaining({ contaId: CONTA, descricao: 'Manutenção · Argo', valor: expect.any(Number) }))
    expect(m.salvarRegraTransacao).toHaveBeenCalledWith('casa', MANUAL, 'Carro e transporte', 'Manutenção')
    expect(r.criarMarca).toHaveBeenCalledWith({ casaId: 'casa', veiculoId: VEIC, tipo: 'manutencao', foraDaMedia: false, transacaoId: MANUAL })
  })
  it('valor inválido ou data futura não gravam nada', async () => {
    const m = manualFalso()
    expect((await lancarGastoVeiculo(repoFalso(), m, { ...e, valor: 'abc' }, HOJE)).ok).toBe(false)
    expect((await lancarGastoVeiculo(repoFalso(), m, { ...e, data: '2027-01-01' }, HOJE)).ok).toBe(false)
    expect(m.criarLancamento).not.toHaveBeenCalled()
  })
  it('se a marca falhar, desfaz o lançamento (não deixa gasto solto)', async () => {
    const r = repoFalso(); r.criarMarca.mockRejectedValue(new Error('x'))
    const m = manualFalso()
    const res = await lancarGastoVeiculo(r, m, e, HOJE)
    expect(res.ok).toBe(false)
    expect(m.apagarLancamento).toHaveBeenCalledWith(MANUAL)
    expect(m.apagarRegraTransacao).toHaveBeenCalledWith(MANUAL)
  })
})

describe('registrarAbastecimentoPago', () => {
  const e = { veiculoId: VEIC, data: '2026-11-20', quantidade: '38,5', km: '45.800', tanqueCheio: true }
  it('sem valor, só grava o abastecimento', async () => {
    const k = kmFalso(); const r = repoFalso()
    expect(await registrarAbastecimentoPago(k, r, manualFalso(), e, HOJE)).toEqual({ ok: true })
    expect(k.criarAbastecimento).toHaveBeenCalledWith('casa-do-veiculo', VEIC, { data: '2026-11-20', quantidade: 38.5, km: 45800, tanqueCheio: true })
    expect(r.criarMarca).not.toHaveBeenCalled()
  })
  it('em dinheiro, cria o gasto e liga o abastecimento a ele', async () => {
    const k = kmFalso(); const r = repoFalso(); const m = manualFalso()
    expect(await registrarAbastecimentoPago(k, r, m, { ...e, pagamento: { forma: 'dinheiro', valor: '250,00' } }, HOJE)).toEqual({ ok: true })
    expect(k.criarAbastecimento).toHaveBeenCalledWith('casa-do-veiculo', VEIC, expect.objectContaining({ gastoId: GASTO }))
  })
  it('km inválido: não cria o gasto em dinheiro', async () => {
    const m = manualFalso()
    const res = await registrarAbastecimentoPago(kmFalso(), repoFalso(), m, { ...e, km: '100', pagamento: { forma: 'dinheiro', valor: '250' } }, HOJE)
    expect(res.ok).toBe(false)
    expect(m.criarLancamento).not.toHaveBeenCalled()
  })
  it('se o abastecimento falhar depois do gasto, desfaz o gasto', async () => {
    const k = kmFalso({ criarAbastecimento: vi.fn(async () => { throw new Error('x') }) })
    const r = repoFalso(); const m = manualFalso()
    const res = await registrarAbastecimentoPago(k, r, m, { ...e, pagamento: { forma: 'dinheiro', valor: '250' } }, HOJE)
    expect(res.ok).toBe(false)
    expect(r.apagarMarca).toHaveBeenCalledWith(GASTO)
    expect(m.apagarLancamento).toHaveBeenCalledWith(MANUAL)
  })
  it('numa compra do banco, marca como combustível e liga', async () => {
    const k = kmFalso(); const r = repoFalso()
    expect(await registrarAbastecimentoPago(k, r, manualFalso(), { ...e, pagamento: { forma: 'banco', transacaoId: TX } }, HOJE)).toEqual({ ok: true })
    expect(r.criarMarca).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'combustivel', transacaoId: TX }))
    expect(k.criarAbastecimento).toHaveBeenCalledWith('casa-do-veiculo', VEIC, expect.objectContaining({ gastoId: GASTO }))
  })
  it('compra do banco já ligada a outro abastecimento é recusada', async () => {
    const k = kmFalso(); const r = repoFalso({ ligado: true })
    const res = await registrarAbastecimentoPago(k, r, manualFalso(), { ...e, pagamento: { forma: 'banco', transacaoId: TX } }, HOJE)
    expect(res.ok).toBe(false)
    expect(k.criarAbastecimento).not.toHaveBeenCalled()
  })
})

describe('completarAbastecimento', () => {
  const e = { gastoId: GASTO, veiculoId: VEIC, data: '2026-11-20', quantidade: '38,5', km: '45.800', tanqueCheio: true }
  it('liga litros e km ao gasto de combustível', async () => {
    const k = kmFalso()
    expect(await completarAbastecimento(k, repoFalso(), e, HOJE)).toEqual({ ok: true })
    expect(k.criarAbastecimento).toHaveBeenCalledWith('casa-do-veiculo', VEIC, expect.objectContaining({ gastoId: GASTO }))
  })
  it('recusa gasto de outro veículo, que não é combustível ou que já tem abastecimento', async () => {
    expect((await completarAbastecimento(kmFalso(), repoFalso({ gasto: { id: GASTO, veiculoId: U(99), tipo: 'combustivel', transacaoId: TX } }), e, HOJE)).ok).toBe(false)
    expect((await completarAbastecimento(kmFalso(), repoFalso({ gasto: { id: GASTO, veiculoId: VEIC, tipo: 'seguro', transacaoId: TX } }), e, HOJE)).ok).toBe(false)
    expect((await completarAbastecimento(kmFalso(), repoFalso({ ligado: true }), e, HOJE)).ok).toBe(false)
  })
})
