import { describe, expect, it } from 'vitest'
import { acharCorrespondencias, saidasDoExtrato, type SaidaDoExtrato } from './contas-a-pagar-extrato'
import type { OcorrenciaConta } from './contas-a-pagar'
import type { TransacaoBruta } from './tipos'

const oc = (nome: string, id: string, vencimento: string, valorEstimado: number, pagamento: OcorrenciaConta['pagamento'] = null): OcorrenciaConta => ({
  tipo: 'conta', contaId: id, nome, grupo: 'Moradia', sub: null, recorrencia: 'mensal', competencia: vencimento.slice(0, 7), vencimento, valorEstimado, pagamento, situacao: pagamento ? 'paga' : 'a_vencer',
})
const saida = (id: string, dia: string, valor: number, descricao = 'ENEL'): SaidaDoExtrato => ({ id, dia, valor, descricao })
const nenhuma = new Set<string>()

describe('saidasDoExtrato', () => {
  const base: TransacaoBruta = { id: 't1', descricao: 'ENEL', valor: -118.4, tipo: 'DEBIT', data: '2026-12-09T15:00:00-03:00', categoria: null, contaTipo: 'BANK' }
  it('aceita saída de conta corrente que veio do banco', () => {
    expect(saidasDoExtrato([base])).toEqual([{ id: 't1', dia: '2026-12-09', valor: 118.4, descricao: 'ENEL' }])
  })
  it('ignora cartão, manual, escondida, dividida e entrada', () => {
    const lixo: TransacaoBruta[] = [
      { ...base, id: 'a', contaTipo: 'CREDIT', valor: 118.4 },
      { ...base, id: 'b', manual: true },
      { ...base, id: 'c', reservada: true },
      { ...base, id: 'd', parte: { origemId: 'x', ordem: 0, de: 2, grupo: 'Moradia', sub: null, natureza: 'gasto' } },
      { ...base, id: 'e', valor: 500, tipo: 'CREDIT' },
    ]
    expect(saidasDoExtrato(lixo)).toEqual([])
  })
})

describe('acharCorrespondencias: parece paga', () => {
  it('sugere a saída com valor até 10% do estimado e até 5 dias do vencimento', () => {
    const r = acharCorrespondencias({ ocorrencias: [oc('Luz', 'a', '2026-12-10', 120)], saidas: [saida('t1', '2026-12-09', 108)], vinculadas: nenhuma, recusadas: [] })
    expect(r).toEqual([{ tipo: 'sugestao', contaId: 'a', competencia: '2026-12', transacaoId: 't1', descricao: 'ENEL', dia: '2026-12-09', valor: 108 }])
  })
  it('não sugere fora do valor ou da janela de dias', () => {
    const o = [oc('Luz', 'a', '2026-12-10', 120)]
    expect(acharCorrespondencias({ ocorrencias: o, saidas: [saida('t1', '2026-12-10', 107.9)], vinculadas: nenhuma, recusadas: [] })).toEqual([])
    expect(acharCorrespondencias({ ocorrencias: o, saidas: [saida('t1', '2026-12-16', 120)], vinculadas: nenhuma, recusadas: [] })).toEqual([])
    expect(acharCorrespondencias({ ocorrencias: o, saidas: [saida('t1', '2026-12-15', 120)], vinculadas: nenhuma, recusadas: [] })).toHaveLength(1)
  })
  it('escolhe a de valor mais próximo e depois a de dia mais próximo', () => {
    const r = acharCorrespondencias({ ocorrencias: [oc('Luz', 'a', '2026-12-10', 120)], saidas: [saida('t1', '2026-12-10', 115), saida('t2', '2026-12-12', 119), saida('t3', '2026-12-09', 119)], vinculadas: nenhuma, recusadas: [] })
    expect(r.map((c) => c.transacaoId)).toEqual(['t3'])
  })
  it('uma saída serve a uma conta só (a de vencimento mais antigo leva)', () => {
    const r = acharCorrespondencias({ ocorrencias: [oc('Água', 'b', '2026-12-12', 100), oc('Luz', 'a', '2026-12-10', 100)], saidas: [saida('t1', '2026-12-11', 100)], vinculadas: nenhuma, recusadas: [] })
    expect(r.map((c) => c.contaId)).toEqual(['a'])
  })
  it('ignora saída já ligada a um pagamento e a que a pessoa recusou', () => {
    const o = [oc('Luz', 'a', '2026-12-10', 120)]
    expect(acharCorrespondencias({ ocorrencias: o, saidas: [saida('t1', '2026-12-10', 120)], vinculadas: new Set(['t1']), recusadas: [] })).toEqual([])
    expect(acharCorrespondencias({ ocorrencias: o, saidas: [saida('t1', '2026-12-10', 120)], vinculadas: nenhuma, recusadas: [{ contaId: 'a', competencia: '2026-12', transacaoId: 't1' }] })).toEqual([])
    // recusar para uma conta não impede sugerir a mesma saída para outra
    expect(acharCorrespondencias({ ocorrencias: [oc('Água', 'b', '2026-12-10', 120)], saidas: [saida('t1', '2026-12-10', 120)], vinculadas: nenhuma, recusadas: [{ contaId: 'a', competencia: '2026-12', transacaoId: 't1' }] })).toHaveLength(1)
  })
  it('conta já paga pelo banco não recebe sugestão', () => {
    const paga = oc('Luz', 'a', '2026-12-10', 120, { contaId: 'a', competencia: '2026-12', valorReal: 120, pagoEm: '2026-12-10', forma: 'banco', transacaoId: null })
    expect(acharCorrespondencias({ ocorrencias: [paga], saidas: [saida('t1', '2026-12-10', 120)], vinculadas: nenhuma, recusadas: [] })).toEqual([])
  })
})

describe('acharCorrespondencias: parece o mesmo pagamento', () => {
  const dinheiro = oc('Luz', 'a', '2026-12-10', 120, { contaId: 'a', competencia: '2026-12', valorReal: 118.4, pagoEm: '2026-12-09', forma: 'dinheiro', transacaoId: 'manual-1' })
  it('avisa quando o extrato traz saída de valor exato perto do dia do pagamento', () => {
    const r = acharCorrespondencias({ ocorrencias: [dinheiro], saidas: [saida('t1', '2026-12-11', 118.4)], vinculadas: new Set(['manual-1']), recusadas: [] })
    expect(r).toEqual([{ tipo: 'duplicidade', contaId: 'a', competencia: '2026-12', transacaoId: 't1', descricao: 'ENEL', dia: '2026-12-11', valor: 118.4 }])
  })
  it('exige valor exato e janela de 5 dias; respeita a recusa', () => {
    expect(acharCorrespondencias({ ocorrencias: [dinheiro], saidas: [saida('t1', '2026-12-11', 118.5)], vinculadas: nenhuma, recusadas: [] })).toEqual([])
    expect(acharCorrespondencias({ ocorrencias: [dinheiro], saidas: [saida('t1', '2026-12-15', 118.4)], vinculadas: nenhuma, recusadas: [] })).toEqual([])
    expect(acharCorrespondencias({ ocorrencias: [dinheiro], saidas: [saida('t1', '2026-12-11', 118.4)], vinculadas: nenhuma, recusadas: [{ contaId: 'a', competencia: '2026-12', transacaoId: 't1' }] })).toEqual([])
  })
  it('a duplicidade leva a saída antes de uma sugestão de outra conta', () => {
    const outra = oc('Água', 'b', '2026-12-10', 118.4)
    const r = acharCorrespondencias({ ocorrencias: [outra, dinheiro], saidas: [saida('t1', '2026-12-10', 118.4)], vinculadas: nenhuma, recusadas: [] })
    expect(r.map((c) => [c.tipo, c.contaId])).toEqual([['duplicidade', 'a']])
  })
})
