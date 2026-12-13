import { describe, expect, it } from 'vitest'
import { avisoDeVencimento, ehAvisoSeparadoDeVencimento, eventosDeVencimento, type VencimentoParaAvisar } from './avisos-vencimentos'

// Dados inventados; nada de valores reais no repositório.

const v = (o: Partial<VencimentoParaAvisar> = {}): VencimentoParaAvisar => ({
  id: 'v1', veiculoId: 'car1', apelido: 'Gol', tipo: 'ipva', nome: null, venceEm: '2026-12-20', contaId: null, arquivado: false, ...o,
})
const marcos = (venceEm: string, hoje = '2026-12-13', o: Partial<VencimentoParaAvisar> = {}) => eventosDeVencimento([v({ venceEm, ...o })], hoje).map((e) => e.marco)

describe('eventosDeVencimento', () => {
  it('avisa em 30 dias, 7 dias, na véspera, no dia e no dia seguinte', () => {
    expect(marcos('2027-01-12')).toEqual(['trinta'])
    expect(marcos('2026-12-20')).toEqual(['sete'])
    expect(marcos('2026-12-14')).toEqual(['vespera'])
    expect(marcos('2026-12-13')).toEqual(['dia'])
    expect(marcos('2026-12-12')).toEqual(['vencido'])
  })

  it('fora dos marcos não avisa (nem 2 dias, nem 2 dias depois)', () => {
    expect(marcos('2026-12-15')).toEqual([])
    expect(marcos('2026-12-11')).toEqual([])
    expect(marcos('2027-03-01')).toEqual([])
  })

  it('vencimento com conta a pagar ligada não avisa (quem avisa é o aviso de contas)', () => {
    expect(marcos('2026-12-13', '2026-12-13', { contaId: 'c1' })).toEqual([])
  })

  it('veículo arquivado não avisa', () => {
    expect(marcos('2026-12-13', '2026-12-13', { arquivado: true })).toEqual([])
  })

  it('a chave leva o vencimento, a data e o marco: renovar recomeça a sequência', () => {
    const antes = eventosDeVencimento([v({ venceEm: '2026-12-14' })], '2026-12-13')[0].chave
    const depois = eventosDeVencimento([v({ venceEm: '2027-12-14' })], '2027-12-13')[0].chave
    expect(antes).toBe('venc:v1:2026-12-14:vespera')
    expect(depois).not.toBe(antes)
  })
})

describe('textos', () => {
  const ev = (venceEm: string) => eventosDeVencimento([v({ venceEm })], '2026-12-13')[0]

  it('texto sem valor, com o apelido do veículo', () => {
    expect(ev('2026-12-20').texto).toBe('IPVA · Gol vence em 7 dias')
    expect(ev('2027-01-12').texto).toBe('IPVA · Gol vence em 30 dias')
    expect(ev('2026-12-14').texto).toBe('IPVA · Gol vence amanhã')
    expect(ev('2026-12-13').texto).toBe('IPVA · Gol vence hoje')
    expect(ev('2026-12-12').texto).toBe('IPVA · Gol venceu ontem')
  })

  it('"Outro" usa o nome dado pela pessoa', () => {
    const e = eventosDeVencimento([v({ tipo: 'outro', nome: 'Vistoria', venceEm: '2026-12-14' })], '2026-12-13')[0]
    expect(e.texto).toBe('Vistoria · Gol vence amanhã')
  })

  it('separados: véspera, dia e vencido; resumo: 30 e 7 dias', () => {
    expect(['trinta', 'sete', 'vespera', 'dia', 'vencido'].map((m) => ehAvisoSeparadoDeVencimento(m as never))).toEqual([false, false, true, true, true])
  })

  it('aviso próprio abre o veículo e tem título por marco', () => {
    expect(avisoDeVencimento(ev('2026-12-14'))).toMatchObject({ titulo: 'Vencimento amanhã', url: '/veiculos/car1' })
    expect(avisoDeVencimento(ev('2026-12-13')).titulo).toBe('Vencimento hoje')
    expect(avisoDeVencimento(ev('2026-12-12')).titulo).toBe('Vencimento atrasado')
  })
})
