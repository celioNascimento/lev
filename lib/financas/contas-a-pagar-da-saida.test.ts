import { describe, expect, it } from 'vitest'
import { ocorrenciasDoMes, resumirContas, avisosDeContas, rotuloDaSituacao, validarNovaConta, type ContaAPagar, type PagamentoConta } from './contas-a-pagar'
import { acharCorrespondencias } from './contas-a-pagar-extrato'
import { contasParecidas, dadosDaSaida, explicacaoDoModo, modoDaConta, nomeSugerido, rascunhoDaConta, recorrenciasDoModo, type ContaAberta, type LancamentoDaConta } from './contas-a-pagar-da-saida'

const HOJE = '2026-12-06'
const luz: ContaAPagar = { id: 'c1', nome: 'Luz', grupo: 'Casa e contas', sub: 'Energia', recorrencia: 'mensal', dia: 10, mes: null, dataAvulsa: null, valorEstimado: 120, inicio: '2026-12', fim: null, noCartao: false, transacaoOrigemId: null }
const netflix: ContaAPagar = { ...luz, id: 'c2', nome: 'Netflix', grupo: 'Lazer', sub: null, dia: 15, valorEstimado: 45, noCartao: true, transacaoOrigemId: 't-cartao' }
const lanc = (extra: Partial<LancamentoDaConta> = {}): LancamentoDaConta => ({ id: 't1', descricao: 'Pix enviado | CPFL Paulista', valor: 118.4, dia: '2026-12-04', tipo: 'corrente', grupo: 'Casa e contas', sub: 'Energia', ...extra })

describe('modoDaConta', () => {
  it('corrente e manual do mês atual viram conta já paga', () => {
    expect(modoDaConta(lanc(), HOJE)).toBe('paga')
    expect(modoDaConta(lanc({ tipo: 'manual' }), HOJE)).toBe('paga')
  })
  it('corrente e manual de mês anterior viram só modelo', () => {
    expect(modoDaConta(lanc({ dia: '2026-11-30' }), HOJE)).toBe('modelo')
    expect(modoDaConta(lanc({ tipo: 'manual', dia: '2025-12-06' }), HOJE)).toBe('modelo')
  })
  it('compra do cartão é sempre "No cartão", em qualquer mês', () => {
    expect(modoDaConta(lanc({ tipo: 'cartao' }), HOJE)).toBe('no_cartao')
    expect(modoDaConta(lanc({ tipo: 'cartao', dia: '2026-10-01' }), HOJE)).toBe('no_cartao')
  })
})

describe('recorrências e explicações', () => {
  it('"uma vez" só quando a saída vira o pagamento do mês', () => {
    expect(recorrenciasDoModo('paga')).toEqual(['mensal', 'anual', 'avulsa'])
    expect(recorrenciasDoModo('modelo')).toEqual(['mensal', 'anual'])
    expect(recorrenciasDoModo('no_cartao')).toEqual(['mensal', 'anual'])
  })
  it('cada modo explica o que vai acontecer', () => {
    expect(explicacaoDoModo('paga', '2026-12-04')).toMatch(/já paga/)
    expect(explicacaoDoModo('modelo', '2026-11-30')).toMatch(/11\/2026.*modelo/)
    expect(explicacaoDoModo('no_cartao', '2026-12-04')).toMatch(/No cartão.*fatura/)
  })
})

describe('nomeSugerido e rascunho', () => {
  it('tira o ruído do Pix e põe maiúsculas', () => {
    expect(nomeSugerido('Transferência enviada pelo Pix | CPFL PAULISTA')).toMatch(/^Cpfl/i)
  })
  it('nunca passa de 40 letras', () => {
    expect(nomeSugerido('A'.repeat(120)).length).toBeLessThanOrEqual(40)
  })
  it('preenche mensal, dia, valor e a categoria do lançamento', () => {
    const r = rascunhoDaConta(lanc(), ['Casa e contas', 'Lazer'])
    expect(r).toMatchObject({ recorrencia: 'mensal', dia: '4', mes: '12', valor: '118,4', grupo: 'Casa e contas', sub: 'Energia', data: '2026-12-04' })
  })
  it('categoria que não existe mais ou "Para revisar" fica em branco para a pessoa escolher', () => {
    expect(rascunhoDaConta(lanc({ grupo: 'Inventada', sub: 'X' }), ['Lazer'])).toMatchObject({ grupo: '', sub: '' })
    expect(rascunhoDaConta(lanc({ grupo: null }), ['Lazer'])).toMatchObject({ grupo: '' })
  })
})

describe('dadosDaSaida e contasParecidas', () => {
  const pagamento: PagamentoConta = { contaId: 'c9', competencia: '2026-12', valorReal: 50, pagoEm: '2026-12-02', forma: 'banco', transacaoId: 't-pago' }
  it('junta as saídas já ligadas (pagamento ou origem de conta) e as contas abertas do mês', () => {
    const d = dadosDaSaida([luz, netflix], [pagamento], '2026-12', HOJE)
    expect([...d.ligadas].sort()).toEqual(['t-cartao', 't-pago'])
    expect(d.abertas.map((a) => a.nome)).toEqual(['Luz'])
  })
  it('conta já paga e conta "No cartão" não são oferecidas para vincular', () => {
    const paga: PagamentoConta = { contaId: 'c1', competencia: '2026-12', valorReal: 120, pagoEm: '2026-12-03', forma: 'banco', transacaoId: null }
    expect(dadosDaSaida([luz, netflix], [paga], '2026-12', HOJE).abertas).toEqual([])
  })
  it('oferece a conta parecida (categoria e valor) só para saída de conta corrente', () => {
    const abertas = dadosDaSaida([luz], [], '2026-12', HOJE).abertas
    expect(contasParecidas(lanc(), abertas).map((a) => a.nome)).toEqual(['Luz'])
    expect(contasParecidas(lanc({ tipo: 'manual' }), abertas)).toEqual([])
    expect(contasParecidas(lanc({ tipo: 'cartao' }), abertas)).toEqual([])
  })
  it('não oferece conta de valor muito diferente, de outra categoria ou de outro mês', () => {
    const abertas: ContaAberta[] = dadosDaSaida([luz], [], '2026-12', HOJE).abertas
    expect(contasParecidas(lanc({ valor: 900 }), abertas)).toEqual([])
    expect(contasParecidas(lanc({ grupo: 'Lazer', sub: null, valor: 300 }), abertas)).toEqual([])
    expect(contasParecidas(lanc({ dia: '2026-11-30' }), abertas)).toEqual([])
  })
  it('mostra no máximo três e a de mesma categoria primeiro', () => {
    const outras = ['a', 'b', 'c'].map((id): ContaAberta => ({ contaId: id, competencia: '2026-12', nome: id, grupo: 'Outros', sub: null, vencimento: '2026-12-05', valorEstimado: 118.4 }))
    const abertas = [...outras, { contaId: 'luz', competencia: '2026-12', nome: 'Luz', grupo: 'Casa e contas', sub: 'Energia', vencimento: '2026-12-10', valorEstimado: 120 }]
    const r = contasParecidas(lanc(), abertas)
    expect(r).toHaveLength(3)
    expect(r[0].nome).toBe('Luz')
  })
})

describe('conta "No cartão" fica fora das somas, dos avisos e das sugestões', () => {
  const contas = [luz, netflix]
  it('aparece na lista do mês com a situação própria', () => {
    const doMes = ocorrenciasDoMes(contas, [], '2026-12', HOJE)
    expect(doMes.map((o) => [o.nome, o.situacao])).toEqual([['Luz', 'a_vencer'], ['Netflix', 'no_cartao']])
    expect(rotuloDaSituacao(doMes[1], HOJE)).toBe('No cartão · dia 15/12')
  })
  it('não entra em "Falta pagar" nem em "Já pago"', () => {
    const r = resumirContas(ocorrenciasDoMes(contas, [], '2026-12', HOJE))
    expect(r).toMatchObject({ falta: 120, faltam: 1, pago: 0, pagas: 0 })
  })
  it('não gera aviso nem fica atrasada', () => {
    const a = avisosDeContas([netflix], [], '2026-12-20')
    expect(a).toMatchObject({ pendentes: 0, atrasadas: 0, falta: 0 })
    expect(ocorrenciasDoMes([netflix], [], '2026-12', '2026-12-20')[0].situacao).toBe('no_cartao')
  })
  it('o extrato nunca sugere "parece paga" para ela', () => {
    const ocorrencias = ocorrenciasDoMes([netflix], [], '2026-12', HOJE)
    const r = acharCorrespondencias({ ocorrencias, saidas: [{ id: 's', dia: '2026-12-15', valor: 45, descricao: 'NETFLIX' }], vinculadas: new Set(), recusadas: [] })
    expect(r).toEqual([])
  })
})

describe('validarNovaConta', () => {
  it('conta nova nasce fora do cartão e sem origem', () => {
    const r = validarNovaConta({ nome: 'Luz', grupo: 'Casa e contas', recorrencia: 'mensal', dia: '10', valorEstimado: '120' }, HOJE)
    expect(r.ok && r.valor).toMatchObject({ noCartao: false, transacaoOrigemId: null })
  })
})
