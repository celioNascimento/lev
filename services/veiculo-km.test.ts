import { describe, expect, it, vi } from 'vitest'
import type { RegistroKm } from '@/lib/veiculos/km'
import { apagarAbastecimento, apagarLeituraKm, atualizarAbastecimento, MAX_REGISTROS_KM_POR_VEICULO, registrarAbastecimento, registrarLeituraKm, type VeiculoKmRepo } from './veiculo-km'

const V = '11111111-1111-4111-8111-111111111111'
const R1 = '22222222-2222-4222-8222-222222222222'
const R2 = '33333333-3333-4333-8333-333333333333'
const HOJE = '2026-12-04'

const registros: RegistroKm[] = [
  { id: R1, origem: 'leitura', data: '2026-11-01', km: 45000 },
  { id: R2, origem: 'abastecimento', data: '2026-11-10', km: 45400 },
]

function repo(o: Partial<VeiculoKmRepo> = {}): VeiculoKmRepo {
  return {
    obterCasaId: async () => 'casa',
    veiculoDaPessoa: async () => ({ casaId: 'casa-do-veiculo', combustivel: 'flex' }),
    registrosKm: async () => registros,
    criarLeitura: vi.fn(async () => {}),
    apagarLeitura: vi.fn(async () => {}),
    criarAbastecimento: vi.fn(async () => {}),
    atualizarAbastecimento: vi.fn(async () => {}),
    apagarAbastecimento: vi.fn(async () => {}),
    ...o,
  }
}

const ABAST = { veiculoId: V, data: '2026-11-20', quantidade: '38,5', km: '45.800', tanqueCheio: true }

describe('registrarAbastecimento', () => {
  it('grava os dados limpos na casa do veículo', async () => {
    const r = repo()
    expect(await registrarAbastecimento(r, ABAST, HOJE)).toEqual({ ok: true })
    expect(r.criarAbastecimento).toHaveBeenCalledWith('casa-do-veiculo', V, { data: '2026-11-20', quantidade: 38.5, km: 45800, tanqueCheio: true })
  })
  it('barra km menor que o último e não grava', async () => {
    const r = repo()
    const res = await registrarAbastecimento(r, { ...ABAST, km: '45.100' }, HOJE)
    expect(res.ok).toBe(false)
    expect(!res.ok && res.erro).toContain('45.400')
    expect(r.criarAbastecimento).not.toHaveBeenCalled()
  })
  it('dado inválido não grava', async () => {
    const r = repo()
    expect((await registrarAbastecimento(r, { ...ABAST, quantidade: '0' }, HOJE)).ok).toBe(false)
    expect((await registrarAbastecimento(r, { ...ABAST, data: '2026-12-05' }, HOJE)).ok).toBe(false)
    expect((await registrarAbastecimento(r, { ...ABAST, tanqueCheio: 'sim' }, HOJE)).ok).toBe(false)
    expect(r.criarAbastecimento).not.toHaveBeenCalled()
  })
  it('no elétrico, a mensagem fala em kWh', async () => {
    const r = repo({ veiculoDaPessoa: async () => ({ casaId: 'c', combustivel: 'eletrico' }) })
    const res = await registrarAbastecimento(r, { ...ABAST, quantidade: '' }, HOJE)
    expect(!res.ok && res.erro).toContain('kWh')
  })
  it('id inválido, veículo de outra casa ou sem acesso: não grava', async () => {
    const a = repo()
    expect((await registrarAbastecimento(a, { ...ABAST, veiculoId: 'x' }, HOJE)).ok).toBe(false)
    const b = repo({ veiculoDaPessoa: async () => null })
    expect(await registrarAbastecimento(b, ABAST, HOJE)).toEqual({ ok: false, erro: 'Veículo não encontrado.' })
    const c = repo({ obterCasaId: async () => null })
    expect((await registrarAbastecimento(c, ABAST, HOJE)).ok).toBe(false)
    expect(a.criarAbastecimento).not.toHaveBeenCalled()
    expect(b.criarAbastecimento).not.toHaveBeenCalled()
    expect(c.criarAbastecimento).not.toHaveBeenCalled()
  })
  it('respeita o limite de registros por veículo', async () => {
    const muitos = Array.from({ length: MAX_REGISTROS_KM_POR_VEICULO }, (_, i) => ({ id: `${i}`, origem: 'leitura' as const, data: '2020-01-01', km: 0 }))
    const r = repo({ registrosKm: async () => muitos })
    expect((await registrarAbastecimento(r, ABAST, HOJE)).ok).toBe(false)
    expect(r.criarAbastecimento).not.toHaveBeenCalled()
  })
  it('falha do banco vira mensagem amigável, sem vazar detalhe', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = repo({ criarAbastecimento: async () => { throw new Error('boom secreto') } })
    const res = await registrarAbastecimento(r, ABAST, HOJE)
    expect(res).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
    spy.mockRestore()
  })
})

describe('atualizarAbastecimento', () => {
  it('atualiza ignorando o próprio registro na conferência do km', async () => {
    const r = repo()
    expect(await atualizarAbastecimento(r, { ...ABAST, id: R2, data: '2026-11-10', km: '45.100' }, HOJE)).toEqual({ ok: true })
    expect(r.atualizarAbastecimento).toHaveBeenCalledWith(R2, expect.objectContaining({ km: 45100 }))
  })
  it('só atualiza abastecimento do veículo (não leitura nem id alheio)', async () => {
    const r = repo()
    expect(await atualizarAbastecimento(r, { ...ABAST, id: R1 }, HOJE)).toEqual({ ok: false, erro: 'Registro não encontrado.' })
    expect(await atualizarAbastecimento(r, { ...ABAST, id: '44444444-4444-4444-8444-444444444444' }, HOJE)).toEqual({ ok: false, erro: 'Registro não encontrado.' })
    expect(r.atualizarAbastecimento).not.toHaveBeenCalled()
  })
  it('barra km que quebra a ordem com os outros registros', async () => {
    const r = repo()
    expect((await atualizarAbastecimento(r, { ...ABAST, id: R2, data: '2026-11-10', km: '44.000' }, HOJE)).ok).toBe(false)
    expect(r.atualizarAbastecimento).not.toHaveBeenCalled()
  })
})

describe('apagarAbastecimento e apagarLeituraKm', () => {
  it('apaga só o tipo certo, do veículo certo', async () => {
    const r = repo()
    expect(await apagarAbastecimento(r, { veiculoId: V, id: R2 })).toEqual({ ok: true })
    expect(r.apagarAbastecimento).toHaveBeenCalledWith(R2)
    expect((await apagarAbastecimento(r, { veiculoId: V, id: R1 })).ok).toBe(false)
    expect(await apagarLeituraKm(r, { veiculoId: V, id: R1 })).toEqual({ ok: true })
    expect(r.apagarLeitura).toHaveBeenCalledWith(R1)
    expect((await apagarLeituraKm(r, { veiculoId: V, id: R2 })).ok).toBe(false)
    expect(r.apagarLeitura).toHaveBeenCalledTimes(1)
  })
  it('sem acesso, não apaga', async () => {
    const r = repo({ veiculoDaPessoa: async () => null })
    expect((await apagarAbastecimento(r, { veiculoId: V, id: R2 })).ok).toBe(false)
    expect(r.apagarAbastecimento).not.toHaveBeenCalled()
  })
})

describe('registrarLeituraKm', () => {
  it('grava o km novo', async () => {
    const r = repo()
    expect(await registrarLeituraKm(r, { veiculoId: V, data: '2026-12-01', km: '46.000' }, HOJE)).toEqual({ ok: true })
    expect(r.criarLeitura).toHaveBeenCalledWith('casa-do-veiculo', V, { data: '2026-12-01', km: 46000 })
  })
  it('barra km menor que o último com mensagem clara', async () => {
    const r = repo()
    const res = await registrarLeituraKm(r, { veiculoId: V, data: '2026-12-01', km: '45.000' }, HOJE)
    expect(!res.ok && res.erro).toContain('não pode ser menor que 45.400')
    expect(r.criarLeitura).not.toHaveBeenCalled()
  })
  it('km vazio ou data futura não grava', async () => {
    const r = repo()
    expect((await registrarLeituraKm(r, { veiculoId: V, data: '2026-12-01', km: '' }, HOJE)).ok).toBe(false)
    expect((await registrarLeituraKm(r, { veiculoId: V, data: '2027-01-01', km: '50000' }, HOJE)).ok).toBe(false)
    expect(r.criarLeitura).not.toHaveBeenCalled()
  })
})
