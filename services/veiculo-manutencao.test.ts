import { describe, expect, it, vi } from 'vitest'
import type { RegistroKm } from '@/lib/veiculos/km'
import type { Plano } from '@/lib/veiculos/manutencao'
import type { ManualRepo } from './manual'
import { apagarPlano, apagarServico, atualizarPlano, criarPlanos, registrarServico, type ManutencaoRepo } from './veiculo-manutencao'
import type { VeiculoGastosRepo } from './veiculo-gastos'
import type { VeiculoKmRepo } from './veiculo-km'

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const V = U(1), P1 = U(2), P2 = U(3), SV = U(4), GASTO = U(5), MANUAL = U(6), CONTA = U(7)
const HOJE = '2026-12-04'
const oleo: Plano = { id: P1, nome: 'Óleo e filtro', aCadaKm: 10000, aCadaMeses: 12 }
const pneus: Plano = { id: P2, nome: 'Pneus', aCadaKm: 40000, aCadaMeses: 60 }

function manutencao(o: Partial<ManutencaoRepo> & { lista?: Plano[]; arquivado?: boolean } = {}) {
  const { lista = [oleo, pneus], arquivado = false, ...resto } = o
  return {
    obterCasaId: vi.fn(async () => 'casa'),
    veiculo: vi.fn(async () => ({ casaId: 'casa-do-veiculo', tipo: 'carro' as const, apelido: 'Argo', arquivado })),
    planos: vi.fn(async () => lista),
    servicos: vi.fn(async () => [{ id: 'i1', servicoId: SV, planoId: P1, descricao: 'Óleo e filtro', data: '2026-11-01', km: 45000, gastoId: null }]),
    criarPlanos: vi.fn(async () => {}),
    atualizarPlano: vi.fn(async () => {}),
    apagarPlano: vi.fn(async () => {}),
    criarServico: vi.fn(async () => {}),
    apagarServico: vi.fn(async () => {}),
    ...resto,
  } as unknown as ManutencaoRepo & Record<string, ReturnType<typeof vi.fn>>
}

const registros: RegistroKm[] = [{ id: U(9), origem: 'leitura', data: '2026-11-01', km: 45000 }]
const kmRepo = () => ({ registrosKm: vi.fn(async () => registros) }) as unknown as VeiculoKmRepo
function gastosRepo() {
  return {
    obterCasaId: vi.fn(async () => 'casa'),
    veiculo: vi.fn(async () => ({ apelido: 'Argo', arquivado: false })),
    transacao: vi.fn(async () => ({ descricao: 'Oficina', valor: -300, contaId: CONTA, contaTipo: 'CREDIT' as const, parcela: null })),
    ehDeProjeto: vi.fn(async () => false),
    marcaDaTransacao: vi.fn(async () => null),
    marcaDaChave: vi.fn(async () => null),
    gasto: vi.fn(async () => null),
    abastecimentoLigado: vi.fn(async () => false),
    criarMarca: vi.fn(async () => GASTO),
    atualizarMarca: vi.fn(async () => {}),
    apagarMarca: vi.fn(async () => {}),
    contaDinheiro: vi.fn(async () => CONTA),
  } satisfies VeiculoGastosRepo
}
const manualRepo = () => ({ criarLancamento: vi.fn(async () => MANUAL), salvarRegraTransacao: vi.fn(async () => {}), apagarRegraTransacao: vi.fn(async () => {}), apagarLancamento: vi.fn(async () => {}) }) as unknown as ManualRepo & { apagarLancamento: ReturnType<typeof vi.fn> }

describe('criarPlanos', () => {
  it('confirma os itens escolhidos, com o intervalo limpo', async () => {
    const r = manutencao({ lista: [] })
    expect(await criarPlanos(r, { veiculoId: V, itens: [{ nome: ' Óleo  e filtro ', aCadaKm: '10.000', aCadaMeses: '12' }, { nome: 'Bateria', aCadaKm: '', aCadaMeses: 36 }] })).toEqual({ ok: true })
    expect(r.criarPlanos).toHaveBeenCalledWith('casa-do-veiculo', V, [{ nome: 'Óleo e filtro', aCadaKm: 10000, aCadaMeses: 12 }, { nome: 'Bateria', aCadaKm: null, aCadaMeses: 36 }])
  })
  it('recusa item sem intervalo, nome repetido (mesmo sem acento), lista vazia e veículo alheio', async () => {
    expect((await criarPlanos(manutencao(), { veiculoId: V, itens: [{ nome: 'Freios', aCadaKm: '', aCadaMeses: '' }] })).ok).toBe(false)
    expect((await criarPlanos(manutencao(), { veiculoId: V, itens: [{ nome: 'oleo e filtro', aCadaKm: 100 }] })).ok).toBe(false)
    expect((await criarPlanos(manutencao(), { veiculoId: V, itens: [] })).ok).toBe(false)
    expect((await criarPlanos(manutencao({ veiculo: vi.fn(async () => null) }), { veiculoId: V, itens: [{ nome: 'Freios', aCadaKm: 100 }] })).ok).toBe(false)
  })
  it('respeita o limite de itens por veículo', async () => {
    const muitos = Array.from({ length: 30 }, (_, i) => ({ id: U(100 + i), nome: `Item ${i}`, aCadaKm: 1, aCadaMeses: null }))
    expect((await criarPlanos(manutencao({ lista: muitos }), { veiculoId: V, itens: [{ nome: 'Mais um', aCadaKm: 100 }] })).ok).toBe(false)
  })
})

describe('atualizarPlano e apagarPlano', () => {
  it('atualiza o intervalo e recusa nome que já é de outro item', async () => {
    const r = manutencao()
    expect(await atualizarPlano(r, { veiculoId: V, id: P1, nome: 'Óleo', aCadaKm: '8.000', aCadaMeses: '' })).toEqual({ ok: true })
    expect(r.atualizarPlano).toHaveBeenCalledWith(P1, { nome: 'Óleo', aCadaKm: 8000, aCadaMeses: null })
    expect((await atualizarPlano(manutencao(), { veiculoId: V, id: P1, nome: 'Pneus', aCadaKm: 1, aCadaMeses: '' })).ok).toBe(false)
  })
  it('apaga só item do próprio veículo', async () => {
    const r = manutencao()
    expect(await apagarPlano(r, { veiculoId: V, id: P2 })).toEqual({ ok: true })
    expect((await apagarPlano(manutencao(), { veiculoId: V, id: U(99) })).ok).toBe(false)
  })
})

describe('registrarServico', () => {
  const e = { veiculoId: V, data: '2026-12-01', km: '46.000', planoIds: [P1, P2] }
  const deps = (m = manutencao(), g = gastosRepo(), ma = manualRepo()) => ({ km: kmRepo(), manutencao: m, gastos: g, manual: ma, gerarId: () => SV })

  it('grava vários itens num serviço só, sem valor', async () => {
    const m = manutencao()
    expect(await registrarServico(deps(m), e, HOJE)).toEqual({ ok: true })
    expect(m.criarServico).toHaveBeenCalledWith('casa-do-veiculo', V, { servicoId: SV, data: '2026-12-01', km: 46000, gastoId: null, itens: [{ planoId: P1, descricao: 'Óleo e filtro' }, { planoId: P2, descricao: 'Pneus' }] })
  })
  it('aceita item avulso junto com os da lista', async () => {
    const m = manutencao()
    await registrarServico(deps(m), { ...e, planoIds: [P1], avulso: ' Alinhamento ' }, HOJE)
    expect(m.criarServico).toHaveBeenCalledWith('casa-do-veiculo', V, expect.objectContaining({ itens: [{ planoId: P1, descricao: 'Óleo e filtro' }, { planoId: null, descricao: 'Alinhamento' }] }))
  })
  it('exige km, ao menos um item e respeita "o km só cresce"', async () => {
    const m = manutencao()
    expect((await registrarServico(deps(m), { ...e, km: '' }, HOJE)).ok).toBe(false)
    expect((await registrarServico(deps(m), { ...e, planoIds: [] }, HOJE)).ok).toBe(false)
    const erro = await registrarServico(deps(m), { ...e, km: '44.000' }, HOJE)
    expect(erro.ok).toBe(false)
    expect(m.criarServico).not.toHaveBeenCalled()
  })
  it('recusa item de outro veículo, repetido, data futura e veículo arquivado', async () => {
    expect((await registrarServico(deps(), { ...e, planoIds: [U(99)] }, HOJE)).ok).toBe(false)
    expect((await registrarServico(deps(), { ...e, planoIds: [P1, P1] }, HOJE)).ok).toBe(false)
    expect((await registrarServico(deps(), { ...e, data: '2027-01-01' }, HOJE)).ok).toBe(false)
    expect((await registrarServico(deps(manutencao({ arquivado: true })), e, HOJE)).ok).toBe(false)
  })
  it('em dinheiro: cria o gasto de manutenção e liga ao serviço', async () => {
    const m = manutencao(); const g = gastosRepo()
    expect(await registrarServico(deps(m, g), { ...e, pagamento: { forma: 'dinheiro', valor: '350,00' } }, HOJE)).toEqual({ ok: true })
    expect(g.criarMarca).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'manutencao', transacaoId: MANUAL }))
    expect(m.criarServico).toHaveBeenCalledWith('casa-do-veiculo', V, expect.objectContaining({ gastoId: GASTO }))
  })
  it('numa compra do banco: marca como manutenção e liga', async () => {
    const m = manutencao(); const g = gastosRepo()
    await registrarServico(deps(m, g), { ...e, pagamento: { forma: 'banco', transacaoId: U(50) } }, HOJE)
    expect(g.criarMarca).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'manutencao', transacaoId: U(50) }))
    expect(m.criarServico).toHaveBeenCalledWith('casa-do-veiculo', V, expect.objectContaining({ gastoId: GASTO }))
  })
  it('valor inválido não grava nada; falha ao gravar desfaz o gasto em dinheiro', async () => {
    const m = manutencao(); const ma = manualRepo()
    expect((await registrarServico(deps(m, gastosRepo(), ma), { ...e, pagamento: { forma: 'dinheiro', valor: 'abc' } }, HOJE)).ok).toBe(false)
    expect(ma.criarLancamento).not.toHaveBeenCalled()
    const m2 = manutencao({ criarServico: vi.fn(async () => { throw new Error('x') }) }); const g = gastosRepo(); const ma2 = manualRepo()
    expect((await registrarServico(deps(m2, g, ma2), { ...e, pagamento: { forma: 'dinheiro', valor: '100' } }, HOJE)).ok).toBe(false)
    expect(g.apagarMarca).toHaveBeenCalledWith(GASTO)
    expect(ma2.apagarLancamento).toHaveBeenCalledWith(MANUAL)
  })
})

describe('apagarServico', () => {
  it('apaga o serviço do veículo e recusa um que não existe', async () => {
    const r = manutencao()
    expect(await apagarServico(r, { veiculoId: V, servicoId: SV })).toEqual({ ok: true })
    expect(r.apagarServico).toHaveBeenCalledWith(V, SV)
    expect((await apagarServico(manutencao(), { veiculoId: V, servicoId: U(99) })).ok).toBe(false)
  })
})
