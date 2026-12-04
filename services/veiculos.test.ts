import { describe, expect, it, vi } from 'vitest'
import { apagarVeiculo, arquivarVeiculo, atualizarVeiculo, criarVeiculo, MAX_VEICULOS_POR_CASA, validarDadosVeiculo, type VeiculosRepo } from './veiculos'

const V = '11111111-1111-4111-8111-111111111111'

function repo(o: Partial<VeiculosRepo> = {}): VeiculosRepo {
  return {
    obterCasaId: async () => 'casa',
    veiculoVisivel: async () => true,
    contarDaCasa: async () => 0,
    criarVeiculo: vi.fn(async () => V),
    atualizarVeiculo: vi.fn(async () => {}),
    definirArquivado: vi.fn(async () => {}),
    apagarVeiculo: vi.fn(async () => {}),
    ...o,
  }
}

const COMPLETO = { tipo: 'carro', apelido: ' Carro  da família ', marca: 'Fiat', modelo: 'Argo', ano: '2021', placa: 'abc-1d23', combustivel: 'flex', valorCompra: '45.000,50', dataCompra: '2024-01-10' }

describe('validarDadosVeiculo', () => {
  it('limpa e converte tudo', () => {
    expect(validarDadosVeiculo(COMPLETO)).toEqual({
      ok: true,
      valor: { tipo: 'carro', apelido: 'Carro da família', marca: 'Fiat', modelo: 'Argo', ano: 2021, placa: 'ABC1D23', combustivel: 'flex', valorCompra: 45000.5, dataCompra: '2024-01-10' },
    })
  })
  it('só tipo e apelido são obrigatórios', () => {
    expect(validarDadosVeiculo({ tipo: 'moto', apelido: 'Moto' })).toEqual({
      ok: true,
      valor: { tipo: 'moto', apelido: 'Moto', marca: null, modelo: null, ano: null, placa: null, combustivel: null, valorCompra: null, dataCompra: null },
    })
  })
  it('devolve a mensagem do primeiro campo errado', () => {
    expect(validarDadosVeiculo({ ...COMPLETO, tipo: 'barco' }).ok).toBe(false)
    expect(validarDadosVeiculo({ ...COMPLETO, apelido: '' }).ok).toBe(false)
    expect(validarDadosVeiculo({ ...COMPLETO, placa: '12' }).ok).toBe(false)
    expect(validarDadosVeiculo({ ...COMPLETO, valorCompra: '0' }).ok).toBe(false)
  })
})

describe('criarVeiculo', () => {
  it('grava os dados limpos na casa do espaço e devolve o id', async () => {
    const r = repo()
    expect(await criarVeiculo(r, COMPLETO)).toEqual({ ok: true, id: V })
    expect(r.criarVeiculo).toHaveBeenCalledWith('casa', expect.objectContaining({ apelido: 'Carro da família', placa: 'ABC1D23', ano: 2021 }))
  })
  it('não grava com dado inválido', async () => {
    const r = repo()
    expect((await criarVeiculo(r, { tipo: 'carro', apelido: '' })).ok).toBe(false)
    expect(r.criarVeiculo).not.toHaveBeenCalled()
  })
  it('sem casa (ex.: em "Tudo") ou sem acesso, não grava', async () => {
    const r = repo({ obterCasaId: async () => null })
    expect((await criarVeiculo(r, COMPLETO)).ok).toBe(false)
    expect(r.criarVeiculo).not.toHaveBeenCalled()
  })
  it('respeita o limite por espaço', async () => {
    const r = repo({ contarDaCasa: async () => MAX_VEICULOS_POR_CASA })
    const res = await criarVeiculo(r, COMPLETO)
    expect(res.ok).toBe(false)
    expect(r.criarVeiculo).not.toHaveBeenCalled()
  })
  it('falha do banco vira mensagem amigável, sem vazar detalhe', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = repo({ criarVeiculo: async () => { throw new Error('boom secreto') } })
    const res = await criarVeiculo(r, COMPLETO)
    expect(res).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
    erro.mockRestore()
  })
})

describe('atualizarVeiculo', () => {
  it('atualiza com dados limpos', async () => {
    const r = repo()
    expect(await atualizarVeiculo(r, { ...COMPLETO, id: V })).toEqual({ ok: true })
    expect(r.atualizarVeiculo).toHaveBeenCalledWith(V, expect.objectContaining({ apelido: 'Carro da família' }))
  })
  it('recusa id inválido, veículo de outra casa e sem acesso', async () => {
    const r = repo({ veiculoVisivel: async () => false })
    expect((await atualizarVeiculo(r, { ...COMPLETO, id: 'x' })).ok).toBe(false)
    expect((await atualizarVeiculo(r, { ...COMPLETO, id: V })).ok).toBe(false)
    expect((await atualizarVeiculo(repo({ obterCasaId: async () => null }), { ...COMPLETO, id: V })).ok).toBe(false)
    expect(r.atualizarVeiculo).not.toHaveBeenCalled()
  })
})

describe('arquivarVeiculo', () => {
  it('arquiva e desarquiva', async () => {
    const r = repo()
    expect(await arquivarVeiculo(r, { id: V, arquivado: true })).toEqual({ ok: true })
    expect(await arquivarVeiculo(r, { id: V, arquivado: false })).toEqual({ ok: true })
    expect(r.definirArquivado).toHaveBeenNthCalledWith(1, V, true)
    expect(r.definirArquivado).toHaveBeenNthCalledWith(2, V, false)
  })
  it('exige o valor booleano e o veículo visível', async () => {
    const r = repo({ veiculoVisivel: async () => false })
    expect((await arquivarVeiculo(r, { id: V, arquivado: 'sim' })).ok).toBe(false)
    expect((await arquivarVeiculo(r, { id: V, arquivado: true })).ok).toBe(false)
    expect(r.definirArquivado).not.toHaveBeenCalled()
  })
})

describe('apagarVeiculo', () => {
  it('apaga só depois de conferir acesso e veículo', async () => {
    const r = repo()
    expect(await apagarVeiculo(r, V)).toEqual({ ok: true })
    expect(r.apagarVeiculo).toHaveBeenCalledWith(V)
  })
  it('recusa id inválido, sem acesso e veículo alheio', async () => {
    const r = repo({ veiculoVisivel: async () => false })
    expect((await apagarVeiculo(r, 'x')).ok).toBe(false)
    expect((await apagarVeiculo(r, V)).ok).toBe(false)
    expect((await apagarVeiculo(repo({ obterCasaId: async () => null }), V)).ok).toBe(false)
    expect(r.apagarVeiculo).not.toHaveBeenCalled()
  })
})
