import { describe, expect, it } from 'vitest'
import type { TransacaoBruta } from '@/lib/financas/tipos'
import { montarDinheiroDoVeiculo } from './dinheiro'
import type { Veiculo } from './tipos'

const veiculo: Veiculo = { id: 'v1', tipo: 'carro', apelido: 'Argo', marca: null, modelo: null, ano: null, placa: null, combustivel: 'flex', valorCompra: 40000, dataCompra: '2024-01-01', arquivado: false }
const t = (o: Partial<TransacaoBruta>): TransacaoBruta => ({ id: 't', descricao: 'Posto', valor: -300, tipo: 'DEBIT', data: '2026-12-02T12:00:00.000Z', categoria: 'Groceries', contaTipo: 'BANK', ...o })

describe('montarDinheiroDoVeiculo', () => {
  it('junta custo do mês, custo por km e "para completar"', () => {
    const d = montarDinheiroDoVeiculo({
      veiculo,
      transacoes: [t({ id: 'a', veiculo: { veiculoId: 'v1', tipo: 'combustivel', foraDaMedia: false, gastoId: 'g1' } }), t({ id: 'b', valor: -100, veiculo: { veiculoId: 'v1', tipo: 'combustivel', foraDaMedia: false, gastoId: 'g2' } })],
      leituras: [{ id: 'l1', data: '2026-11-20', km: 1000 }, { id: 'l2', data: '2026-12-03', km: 1800 }],
      abastecimentos: [{ id: 'ab', data: '2026-12-02', quantidade: 30, km: 1700, tanqueCheio: true, gastoId: 'g1' }],
      regras: [],
      hoje: '2026-12-04',
    })
    expect(d.resumo.mes).toBe(400)
    expect(d.resumo.porKmMes).toBe(0.5)
    expect(d.resumo.totalDesdeCompra).toBe(40400)
    expect(d.paraCompletar.map((c) => c.gastoId)).toEqual(['g2'])
  })
  it('sem km rodado no mês, o custo por km é nulo', () => {
    const d = montarDinheiroDoVeiculo({ veiculo, transacoes: [t({ veiculo: { veiculoId: 'v1', tipo: 'seguro', foraDaMedia: true, gastoId: 'g1' } })], leituras: [], abastecimentos: [], regras: [], hoje: '2026-12-04' })
    expect(d.resumo.porKmMes).toBeNull()
    expect(d.resumo.mes).toBe(300)
  })
})
