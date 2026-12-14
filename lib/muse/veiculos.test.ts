import { describe, expect, it } from 'vitest'
import type { VeiculoParaOMuse } from './veiculos'
import { CAMPOS_DO_MUSE } from './lista-branca'
import { veiculosParaOMuse } from './veiculos'

const base = (): VeiculoParaOMuse => ({
  veiculo: { id: 'uuid-1', tipo: 'carro', apelido: 'Gol', marca: 'VW', modelo: 'Gol 1.0', ano: 2018, placa: 'ABC1D23', combustivel: 'flex', valorCompra: 40000, dataCompra: '2020-01-01', arquivado: false },
  km: { km: 46200, data: '2026-12-10' },
  consumo: { medio: 11.234, ultimo: 10.5, trechos: 3 },
  dinheiro: { mes: 300.456, ano: 4200, porKmMes: 0.4567, porKmAno: null, porTipo: [{ tipo: 'combustivel', valor: 1000 }], gastosDesdeCompra: 9000, valorCompra: 40000, totalDesdeCompra: 49000 },
  manutencao: {
    planos: [{ id: 'p1', nome: 'Óleo e filtro', aCadaKm: 10000, aCadaMeses: 12, estado: 'perto', texto: 'faltam 400 km', ultimaData: '2026-01-10', ultimoKm: 36500 }],
    servicos: [{ servicoId: 's1', data: '2026-01-10', km: 36500, itens: ['Óleo'], valor: 350 }],
    sugestoes: [],
    atencao: 1,
  },
  vencimentos: { itens: [{ id: 'v1', tipo: 'ipva', nome: 'IPVA', venceEm: '2026-12-20', estado: 'perto', texto: 'vence em 7 dias', contaId: 'conta-1', valorPago: null, pagoEm: null, anteriores: ['2025-12-20'] }], faltam: ['seguro'], atencao: 1 },
})

describe('veiculosParaOMuse', () => {
  it('entrega só apelido, tipo e ano, com custos agregados, sem placa, marca, modelo, valor de compra nem ids', () => {
    const [v] = veiculosParaOMuse([base()])
    expect(v).toMatchObject({ apelido: 'Gol', tipo: 'carro', ano: 2018, kmAtual: 46200, kmAtualEm: '2026-12-10', consumoMedio: 11.23, consumoUltimo: 10.5, consumoUnidade: 'km/l', pedemAtencao: 2, gastoMes: 300.46, gastoAno: 4200, custoPorKmMes: 0.46, custoPorKmAno: null })
    const json = JSON.stringify(v)
    for (const proibido of ['ABC1D23', 'VW', 'Gol 1.0', '40000', '9000', '49000', 'uuid-1', 'conta-1', 'p1', 'v1', '350', '2025-12-20']) expect(json).not.toContain(proibido)
  })
  it('só as chaves da lista branca saem, no veículo e em cada vencimento e item de manutenção', () => {
    const [v] = veiculosParaOMuse([base()]) as { vencimentos: object[]; manutencao: object[] }[]
    expect(Object.keys(v).sort()).toEqual([...CAMPOS_DO_MUSE.veiculos, 'vencimentos', 'manutencao'].sort())
    expect(Object.keys(v.vencimentos[0]).sort()).toEqual([...CAMPOS_DO_MUSE['veiculos-vencimentos']].sort())
    expect(Object.keys(v.manutencao[0]).sort()).toEqual([...CAMPOS_DO_MUSE['veiculos-manutencao']].sort())
    expect(v.vencimentos[0]).toEqual({ nome: 'IPVA', venceEm: '2026-12-20', estado: 'perto', texto: 'vence em 7 dias' })
  })
  it('veículo arquivado não sai', () => {
    const arquivado = base()
    arquivado.veiculo.arquivado = true
    expect(veiculosParaOMuse([arquivado])).toEqual([])
  })
  it('elétrico usa km/kWh; sem km nem consumo, os campos viram nulos (nunca zero inventado)', () => {
    const e = base()
    e.veiculo.combustivel = 'eletrico'
    e.km = null
    e.consumo = { medio: null, ultimo: null, trechos: 0 }
    expect(veiculosParaOMuse([e])[0]).toMatchObject({ kmAtual: null, kmAtualEm: null, consumoMedio: null, consumoUltimo: null, consumoUnidade: 'km/kWh' })
  })
})
