import { describe, expect, it } from 'vitest'
import { acharCorrespondencias, candidatasParaVincular, categoriaCombina, MAX_CANDIDATAS, saidasDoExtrato, type SaidaDoExtrato } from './contas-a-pagar-extrato'
import type { OcorrenciaConta } from './contas-a-pagar'
import type { TransacaoBruta } from './tipos'

const oc = (nome: string, id: string, vencimento: string, valorEstimado: number, pagamento: OcorrenciaConta['pagamento'] = null): OcorrenciaConta => ({
  tipo: 'conta', contaId: id, nome, grupo: 'Moradia', sub: null, recorrencia: 'mensal', competencia: vencimento.slice(0, 7), vencimento, valorEstimado, valorDaConta: valorEstimado, ajustadoNoMes: false, pagamento, situacao: pagamento ? 'paga' : 'a_vencer',
})
const saida = (id: string, dia: string, valor: number, descricao = 'ENEL', grupo?: string | null, sub?: string | null): SaidaDoExtrato => ({ id, dia, valor, descricao, grupo, sub })
const conta = (id: string, grupo: string, sub: string | null, vencimento: string, valorEstimado: number): OcorrenciaConta => ({ ...oc('Luz', id, vencimento, valorEstimado), grupo, sub })
const nenhuma = new Set<string>()

describe('saidasDoExtrato', () => {
  const base: TransacaoBruta = { id: 't1', descricao: 'ENEL', valor: -118.4, tipo: 'DEBIT', data: '2026-12-09T15:00:00-03:00', categoria: null, contaTipo: 'BANK' }
  it('aceita saída de conta corrente que veio do banco', () => {
    expect(saidasDoExtrato([base])).toEqual([{ id: 't1', dia: '2026-12-09', valor: 118.4, descricao: 'ENEL', grupo: 'Outros', sub: null }])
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

describe('categoriaCombina', () => {
  it('exata: mesmo grupo e mesma sub (sem ligar para maiúsculas e espaços)', () => {
    expect(categoriaCombina({ grupo: 'Moradia', sub: 'Luz' }, { grupo: ' moradia ', sub: 'LUZ' })).toBe('exata')
  })
  it('conta com sub e saída de outra sub ou sem sub: não combina', () => {
    expect(categoriaCombina({ grupo: 'Moradia', sub: 'Luz' }, { grupo: 'Moradia', sub: 'Água' })).toBeNull()
    expect(categoriaCombina({ grupo: 'Moradia', sub: 'Luz' }, { grupo: 'Moradia', sub: null })).toBeNull()
  })
  it('conta sem sub: basta o grupo', () => {
    expect(categoriaCombina({ grupo: 'Moradia', sub: null }, { grupo: 'Moradia', sub: 'Luz' })).toBe('grupo')
  })
  it('grupo diferente ou saída sem categoria: não combina', () => {
    expect(categoriaCombina({ grupo: 'Moradia', sub: null }, { grupo: 'Lazer', sub: null })).toBeNull()
    expect(categoriaCombina({ grupo: 'Moradia', sub: null }, {})).toBeNull()
  })
})

describe('acharCorrespondencias: a categoria amplia a sugestão', () => {
  const pedido = (o: OcorrenciaConta, saidas: SaidaDoExtrato[]) => acharCorrespondencias({ ocorrencias: [o], saidas, vinculadas: nenhuma, recusadas: [] })

  it('mesma categoria e sub: aceita valor até 50% do estimado e até 10 dias do vencimento', () => {
    const o = conta('a', 'Moradia', 'Luz', '2026-12-10', 100)
    expect(pedido(o, [saida('t1', '2026-12-20', 150, 'ENEL', 'Moradia', 'Luz')]).map((c) => c.transacaoId)).toEqual(['t1'])
    expect(pedido(o, [saida('t1', '2026-12-20', 150.5, 'ENEL', 'Moradia', 'Luz')])).toEqual([])
    expect(pedido(o, [saida('t1', '2026-12-21', 100, 'ENEL', 'Moradia', 'Luz')])).toEqual([])
  })

  it('conta sem subcategoria: só o grupo, com folga menor (30%)', () => {
    const o = conta('a', 'Moradia', null, '2026-12-10', 100)
    expect(pedido(o, [saida('t1', '2026-12-10', 130, 'ENEL', 'Moradia', 'Luz')])).toHaveLength(1)
    expect(pedido(o, [saida('t1', '2026-12-10', 131, 'ENEL', 'Moradia', 'Luz')])).toEqual([])
  })

  it('sem categoria igual, vale a regra de sempre (10% e 5 dias)', () => {
    const o = conta('a', 'Moradia', 'Luz', '2026-12-10', 100)
    expect(pedido(o, [saida('t1', '2026-12-10', 140, 'MERCADO', 'Mercado', null)])).toEqual([])
    expect(pedido(o, [saida('t1', '2026-12-10', 140, 'ENEL', 'Moradia', 'Água')])).toEqual([])
    expect(pedido(o, [saida('t1', '2026-12-16', 100, 'MERCADO', 'Mercado', null)])).toEqual([])
    expect(pedido(o, [saida('t1', '2026-12-10', 105, 'MERCADO', 'Mercado', null)])).toHaveLength(1)
  })

  it('entre duas que servem, a de mesma categoria ganha, mesmo com valor menos próximo', () => {
    const o = conta('a', 'Moradia', 'Luz', '2026-12-10', 100)
    const r = pedido(o, [saida('longe', '2026-12-10', 100, 'OUTRO', 'Lazer', null), saida('cat', '2026-12-12', 120, 'ENEL', 'Moradia', 'Luz')])
    expect(r.map((c) => c.transacaoId)).toEqual(['cat'])
  })

  it('continua respeitando recusa, saída já ligada e conta já paga', () => {
    const o = conta('a', 'Moradia', 'Luz', '2026-12-10', 100)
    const s = saida('t1', '2026-12-10', 150, 'ENEL', 'Moradia', 'Luz')
    expect(acharCorrespondencias({ ocorrencias: [o], saidas: [s], vinculadas: nenhuma, recusadas: [{ contaId: 'a', competencia: '2026-12', transacaoId: 't1' }] })).toEqual([])
    expect(acharCorrespondencias({ ocorrencias: [o], saidas: [s], vinculadas: new Set(['t1']), recusadas: [] })).toEqual([])
  })
})

describe('candidatasParaVincular', () => {
  const o = { grupo: 'Moradia', sub: 'Luz', vencimento: '2026-12-10', pagamento: null }

  it('põe as de mesma categoria primeiro e depois as mais perto da data', () => {
    const r = candidatasParaVincular(o, [saida('longe', '2026-12-10', 50, 'X', 'Lazer'), saida('grupo', '2026-12-10', 50, 'Y', 'Moradia', 'Água'), saida('exata2', '2026-12-14', 90, 'Z', 'Moradia', 'Luz'), saida('exata1', '2026-12-11', 90, 'W', 'Moradia', 'Luz')], nenhuma)
    expect(r.map((c) => [c.id, c.categoria])).toEqual([['exata1', 'exata'], ['exata2', 'exata'], ['grupo', null], ['longe', null]])
  })

  it('conta sem sub: as do mesmo grupo contam como "grupo" e vêm antes das de fora', () => {
    const r = candidatasParaVincular({ ...o, sub: null }, [saida('fora', '2026-12-10', 1, 'X', 'Lazer'), saida('g', '2026-12-12', 1, 'Y', 'Moradia', 'Luz')], nenhuma)
    expect(r.map((c) => [c.id, c.categoria])).toEqual([['g', 'grupo'], ['fora', null]])
  })

  it('tira as já ligadas a pagamento e as a mais de 45 dias da data de referência', () => {
    const r = candidatasParaVincular(o, [saida('ligada', '2026-12-10', 1), saida('longe', '2027-01-30', 1), saida('ok', '2026-11-20', 1)], new Set(['ligada']))
    expect(r.map((c) => c.id)).toEqual(['ok'])
  })

  it('conta já paga usa o dia do pagamento como referência', () => {
    const paga = { ...o, vencimento: '2026-12-10', pagamento: { pagoEm: '2027-01-20' } }
    expect(candidatasParaVincular(paga, [saida('perto', '2027-01-21', 1), saida('venc', '2026-11-01', 1)], nenhuma).map((c) => c.id)).toEqual(['perto'])
  })

  it('mostra no máximo 15', () => {
    const muitas = Array.from({ length: 30 }, (_, i) => saida(`s${String(i).padStart(2, '0')}`, '2026-12-10', 10 + i))
    expect(candidatasParaVincular(o, muitas, nenhuma)).toHaveLength(MAX_CANDIDATAS)
  })
})
