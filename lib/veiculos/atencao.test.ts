import { describe, expect, it } from 'vitest'
import { atencaoDoVeiculo } from './atencao'

const base = { tipo: 'carro' as const, leituras: [], abastecimentos: [], planos: [], itens: [], vencimentos: [], historico: [], pagamentos: [], hoje: '2026-06-10' }

describe('atencaoDoVeiculo', () => {
  it('sem nada cadastrado, nada pede atenção', () => {
    expect(atencaoDoVeiculo(base)).toBe(0)
  })
  it('soma vencimento vencido/perto e manutenção atrasada/perto; pago e em dia não contam', () => {
    const n = atencaoDoVeiculo({
      ...base,
      leituras: [{ id: 'l', data: '2026-06-01', km: 50500 }],
      planos: [{ id: 'p1', nome: 'Óleo e filtro', aCadaKm: 10000, aCadaMeses: 12 }],
      itens: [{ id: 'i', servicoId: 's', planoId: 'p1', descricao: 'Óleo e filtro', data: '2026-01-10', km: 40000, gastoId: null }],
      vencimentos: [
        { id: 'a', tipo: 'ipva', nome: null, venceEm: '2026-06-01', contaId: null },
        { id: 'b', tipo: 'seguro', nome: null, venceEm: '2026-06-20', contaId: 'k' },
        { id: 'c', tipo: 'licenciamento', nome: null, venceEm: '2026-12-01', contaId: null },
        { id: 'd', tipo: 'outro', nome: 'Vistoria', venceEm: '2026-06-02', contaId: 'k2' },
      ],
      pagamentos: [{ contaId: 'k2', competencia: '2026-06', valorReal: 10, pagoEm: '2026-06-02', transacaoId: null }],
    })
    // óleo atrasado (50.500 > 50.000) + IPVA vencido + seguro perto = 3 (licenciamento em dia, vistoria paga)
    expect(n).toBe(3)
  })
})
