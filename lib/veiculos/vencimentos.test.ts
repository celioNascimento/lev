import { describe, expect, it } from 'vitest'
import type { TransacaoBruta } from '@/lib/financas/tipos'
import { nomeDaConta, nomeDoVencimento, renovacaoSugerida, statusDoVencimento, textoDoVencimento, tipoDoGasto } from './vencimentos'
import { comPagamentosDeVencimento, ligacoesDePagamento, montarVencimentos } from './vencimentos-tela'

describe('status do vencimento', () => {
  it('vencido, perto (até 30 dias), em dia e pago', () => {
    expect(statusDoVencimento('2026-06-09', '2026-06-10', false)).toEqual({ estado: 'vencido', dias: -1 })
    expect(statusDoVencimento('2026-06-10', '2026-06-10', false).estado).toBe('perto')
    expect(statusDoVencimento('2026-07-10', '2026-06-10', false).estado).toBe('perto')
    expect(statusDoVencimento('2026-07-11', '2026-06-10', false).estado).toBe('em_dia')
    expect(statusDoVencimento('2026-06-01', '2026-06-10', true).estado).toBe('pago')
  })
  it('textos', () => {
    expect(textoDoVencimento(0)).toBe('Vence hoje')
    expect(textoDoVencimento(1)).toBe('Vence amanhã')
    expect(textoDoVencimento(12)).toBe('Vence em 12 dias')
    expect(textoDoVencimento(-1)).toBe('Venceu há 1 dia')
    expect(textoDoVencimento(-5)).toBe('Venceu há 5 dias')
  })
  it('nomes, tipo de gasto e renovação sugerida (+1 ano, 29/02 vira 28/02)', () => {
    expect(nomeDoVencimento({ tipo: 'outro', nome: 'Vistoria' })).toBe('Vistoria')
    expect(nomeDoVencimento({ tipo: 'cnh', nome: null })).toBe('CNH')
    expect(nomeDaConta({ tipo: 'ipva', nome: null }, 'Moto')).toBe('IPVA · Moto')
    expect(tipoDoGasto('seguro')).toBe('seguro')
    expect(tipoDoGasto('cnh')).toBe('outros')
    expect(renovacaoSugerida('2028-02-29')).toBe('2029-02-28')
  })
})

const venc = (o: Partial<{ id: string; tipo: 'ipva' | 'seguro' | 'outro' | 'cnh'; nome: string | null; venceEm: string; contaId: string | null }>) => ({ id: 'v', tipo: 'ipva' as const, nome: null, venceEm: '2026-07-01', contaId: null, ...o })

describe('montarVencimentos', () => {
  it('ordena por urgência, marca pago, lista o que falta e conta a atenção', () => {
    const m = montarVencimentos({
      vencimentos: [venc({ id: 'a', tipo: 'ipva', venceEm: '2026-08-30', contaId: 'k1' }), venc({ id: 'b', tipo: 'seguro', venceEm: '2026-06-01' }), venc({ id: 'c', tipo: 'outro', nome: 'Vistoria', venceEm: '2026-12-01' })],
      historico: [{ vencimentoId: 'b', venceuEm: '2025-06-01', contaId: null }, { vencimentoId: 'b', venceuEm: '2024-06-01', contaId: null }],
      pagamentos: [{ contaId: 'k1', competencia: '2026-08', valorReal: 900, pagoEm: '2026-06-05', transacaoId: 't1' }],
      hoje: '2026-06-10',
    })
    expect(m.itens.map((i) => [i.id, i.estado])).toEqual([['b', 'vencido'], ['c', 'em_dia'], ['a', 'pago']])
    expect(m.itens[0].anteriores).toEqual(['2025-06-01', '2024-06-01'])
    expect(m.itens[2]).toMatchObject({ valorPago: 900, pagoEm: '2026-06-05' })
    expect(m.faltam).toEqual(['licenciamento'])
    expect(m.atencao).toBe(1)
  })
})

const t = (id: string, veiculo?: TransacaoBruta['veiculo']): TransacaoBruta => ({ id, veiculo } as unknown as TransacaoBruta)

describe('pagamentos de vencimento nos Custos', () => {
  const entrada = {
    vencimentos: [venc({ id: 'a', tipo: 'ipva', contaId: 'k1' }), venc({ id: 'b', tipo: 'cnh', contaId: null })],
    historico: [{ vencimentoId: 'a', venceuEm: '2025-07-01', contaId: 'k0' }],
    pagamentos: [
      { contaId: 'k1', competencia: '2026-07', valorReal: 900, pagoEm: '2026-06-05', transacaoId: 't1' },
      { contaId: 'k0', competencia: '2025-07', valorReal: 850, pagoEm: '2025-06-05', transacaoId: 't0' },
      { contaId: 'k1', competencia: '2026-08', valorReal: 1, pagoEm: '2026-06-05', transacaoId: 't1' },
      { contaId: 'k9', competencia: '2026-07', valorReal: 5, pagoEm: '2026-06-05', transacaoId: 'tx' },
      { contaId: 'k1', competencia: '2026-09', valorReal: 5, pagoEm: '2026-06-05', transacaoId: null },
    ],
  }
  it('inclui a renovação antiga, sem repetir a mesma compra', () => {
    expect(ligacoesDePagamento(entrada)).toEqual([{ transacaoId: 't1', tipo: 'ipva' }, { transacaoId: 't0', tipo: 'ipva' }])
  })
  it('marca só o que ainda não tem marca (a marca da pessoa vale)', () => {
    const marcada = { veiculoId: 'v9', tipo: 'outros' as const, foraDaMedia: true, gastoId: 'g' }
    const r = comPagamentosDeVencimento([t('t1'), t('t0', marcada), t('t2')], 'v1', ligacoesDePagamento(entrada))
    expect(r[0].veiculo).toEqual({ veiculoId: 'v1', tipo: 'ipva', foraDaMedia: false, gastoId: 'venc-t1' })
    expect(r[1].veiculo).toBe(marcada)
    expect(r[2].veiculo).toBeUndefined()
  })
})
