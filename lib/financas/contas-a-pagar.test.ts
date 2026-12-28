import { describe, expect, it } from 'vitest'
import {
  atrasadasAntes, avisosDeContas, comValoresDoMes, linhaDeFatura, validarValorDoMes, valorNoMes, ordenarPorVencimento, rotuloDaSituacao, ocorrenciasDoMes, ocorreEm, resumirContas, situacaoDa, validarMesDeEncerramento, validarNovaConta, vencimentoNoMes,
  type ContaAPagar, type PagamentoConta,
} from './contas-a-pagar'

const base: Omit<ContaAPagar, 'id' | 'nome' | 'recorrencia' | 'dia' | 'mes' | 'dataAvulsa'> = { grupo: 'Moradia', sub: null, valorEstimado: 100, inicio: '2026-10', fim: null, noCartao: false, transacaoOrigemId: null }
const luz: ContaAPagar = { ...base, id: 'a', nome: 'Luz', recorrencia: 'mensal', dia: 10, mes: null, dataAvulsa: null }
const ipva: ContaAPagar = { ...base, id: 'b', nome: 'IPVA', recorrencia: 'anual', dia: 20, mes: 12, dataAvulsa: null, valorEstimado: 1500 }
const conserto: ContaAPagar = { ...base, id: 'c', nome: 'Conserto', recorrencia: 'avulsa', dia: null, mes: null, dataAvulsa: '2026-12-05', valorEstimado: 300, inicio: '2026-12' }
const pag = (contaId: string, competencia: string, valorReal = 90): PagamentoConta => ({ contaId, competencia, valorReal, pagoEm: `${competencia}-10`, forma: 'banco', transacaoId: null })

describe('ocorreEm e vencimentoNoMes', () => {
  it('mensal vale do início ao fim', () => {
    expect(ocorreEm(luz, '2026-09')).toBe(false)
    expect(ocorreEm(luz, '2026-10')).toBe(true)
    expect(ocorreEm({ ...luz, fim: '2026-11' }, '2026-12')).toBe(false)
    expect(ocorreEm({ ...luz, fim: '2026-11' }, '2026-11')).toBe(true)
  })
  it('anual só no mês certo e avulsa só no mês da data', () => {
    expect(ocorreEm(ipva, '2026-12')).toBe(true)
    expect(ocorreEm(ipva, '2026-11')).toBe(false)
    expect(ocorreEm(conserto, '2026-12')).toBe(true)
    expect(ocorreEm(conserto, '2027-12')).toBe(false)
  })
  it('dia 31 em mês curto vira o último dia', () => {
    const c = { ...luz, dia: 31 }
    expect(vencimentoNoMes(c, '2026-11')).toBe('2026-11-30')
    expect(vencimentoNoMes(c, '2028-02')).toBe('2028-02-29')
    expect(vencimentoNoMes(conserto, '2026-12')).toBe('2026-12-05')
  })
})

describe('situacaoDa', () => {
  it('classifica pelo dia de hoje', () => {
    expect(situacaoDa('2026-12-10', true, '2026-12-20')).toBe('paga')
    expect(situacaoDa('2026-12-03', false, '2026-12-04')).toBe('atrasada')
    expect(situacaoDa('2026-12-04', false, '2026-12-04')).toBe('hoje')
    expect(situacaoDa('2026-12-07', false, '2026-12-04')).toBe('em_breve')
    expect(situacaoDa('2026-12-08', false, '2026-12-04')).toBe('a_vencer')
  })
})

describe('ocorrenciasDoMes, atrasadasAntes e resumirContas', () => {
  const contas = [luz, ipva, conserto]
  it('lista o mês por vencimento com o pagamento ligado', () => {
    const lista = ocorrenciasDoMes(contas, [pag('a', '2026-12')], '2026-12', '2026-12-04')
    expect(lista.map((o) => [o.nome, o.vencimento, o.situacao])).toEqual([
      ['Conserto', '2026-12-05', 'em_breve'],
      ['Luz', '2026-12-10', 'paga'],
      ['IPVA', '2026-12-20', 'a_vencer'],
    ])
  })
  it('acha as atrasadas de meses anteriores, só as sem pagamento', () => {
    const atrasadas = atrasadasAntes(contas, [pag('a', '2026-10')], '2026-12', '2026-12-04')
    expect(atrasadas.map((o) => [o.nome, o.competencia])).toEqual([['Luz', '2026-11']])
  })
  it('resume: falta pelo estimado e pago pelo real', () => {
    const lista = ocorrenciasDoMes(contas, [pag('a', '2026-12', 87.5)], '2026-12', '2026-12-04')
    expect(resumirContas(lista)).toEqual({ falta: 1800, pago: 87.5, faltam: 2, pagas: 1, atrasadas: 0 })
  })
})

describe('validarNovaConta', () => {
  const ok = { nome: 'Internet', grupo: 'Moradia', recorrencia: 'mensal', dia: '15', valorEstimado: '99,90' }
  it('aceita mensal e começa no mês de hoje', () => {
    const r = validarNovaConta(ok, '2026-12-04')
    expect(r).toEqual({ ok: true, valor: { nome: 'Internet', grupo: 'Moradia', sub: null, recorrencia: 'mensal', dia: 15, mes: null, dataAvulsa: null, valorEstimado: 99.9, inicio: '2026-12', noCartao: false, transacaoOrigemId: null } })
  })
  it('anual exige mês; avulsa exige data e pode ser de mês passado', () => {
    expect(validarNovaConta({ ...ok, recorrencia: 'anual' }, '2026-12-04')).toMatchObject({ ok: false })
    expect(validarNovaConta({ ...ok, recorrencia: 'anual', mes: 3 }, '2026-12-04')).toMatchObject({ ok: true, valor: { mes: 3, inicio: '2026-12' } })
    expect(validarNovaConta({ ...ok, recorrencia: 'avulsa' }, '2026-12-04')).toMatchObject({ ok: false })
    expect(validarNovaConta({ ...ok, recorrencia: 'avulsa', data: '2026-11-20' }, '2026-12-04')).toMatchObject({ ok: true, valor: { dataAvulsa: '2026-11-20', inicio: '2026-11' } })
  })
  it('recusa dado ruim', () => {
    expect(validarNovaConta({ ...ok, dia: 32 }, '2026-12-04')).toMatchObject({ ok: false })
    expect(validarNovaConta({ ...ok, valorEstimado: 0 }, '2026-12-04')).toMatchObject({ ok: false })
    expect(validarNovaConta({ ...ok, grupo: '' }, '2026-12-04')).toMatchObject({ ok: false })
    expect(validarNovaConta({ ...ok, recorrencia: 'semanal' }, '2026-12-04')).toMatchObject({ ok: false })
    expect(validarNovaConta({ ...ok, recorrencia: 'avulsa', data: '2026-02-31' }, '2026-12-04')).toMatchObject({ ok: false })
  })
})

describe('validarMesDeEncerramento', () => {
  it('o último mês é o anterior ao escolhido, e não pode ser o primeiro', () => {
    expect(validarMesDeEncerramento('2026-12', luz)).toEqual({ ok: true, valor: '2026-11' })
    expect(validarMesDeEncerramento('2026-10', luz)).toMatchObject({ ok: false })
    expect(validarMesDeEncerramento('x', luz)).toMatchObject({ ok: false })
  })
})

describe('fatura do cartão na lista', () => {
  it('fatura paga conta como paga e entra no "já pago"; a aberta entra no "falta"', () => {
    const paga = linhaDeFatura({ cartaoId: 'k', nome: 'Nubank', competencia: '2026-12', vencimento: '2026-12-07', valor: 1000, paga: true }, '2026-12-04')
    const aberta = linhaDeFatura({ cartaoId: 'j', nome: 'Inter', competencia: '2026-12', vencimento: '2026-12-02', valor: 500.5, paga: false }, '2026-12-04')
    expect(paga.situacao).toBe('paga')
    expect(aberta.situacao).toBe('atrasada')
    expect(resumirContas([paga, aberta])).toEqual({ falta: 500.5, pago: 1000, faltam: 1, pagas: 1, atrasadas: 1 })
  })
  it('ordena por vencimento e depois por nome', () => {
    const l = ordenarPorVencimento([{ vencimento: '2026-12-10', nome: 'B' }, { vencimento: '2026-12-02', nome: 'Z' }, { vencimento: '2026-12-10', nome: 'A' }])
    expect(l.map((x) => x.nome)).toEqual(['Z', 'A', 'B'])
  })
})

describe('rotuloDaSituacao', () => {
  const l = (situacao: 'paga' | 'atrasada' | 'hoje' | 'em_breve' | 'a_vencer', vencimento: string, pagamento: { pagoEm?: string } | null = null) => rotuloDaSituacao({ situacao, vencimento, pagamento }, '2026-12-04')
  it('escreve cada situação', () => {
    expect(l('paga', '2026-12-10', { pagoEm: '2026-12-09' })).toBe('Paga em 09/12')
    expect(l('paga', '2026-12-10', {})).toBe('Paga')
    expect(l('atrasada', '2026-12-02')).toBe('Venceu 02/12')
    expect(l('hoje', '2026-12-04')).toBe('Vence hoje')
    expect(l('em_breve', '2026-12-05')).toBe('Vence em 1 dia')
    expect(l('em_breve', '2026-12-07')).toBe('Vence em 3 dias')
    expect(l('a_vencer', '2026-12-20')).toBe('Vence 20/12')
  })
})

describe('avisosDeContas', () => {
  it('conta atrasada, a que vence hoje e a que vence em breve pedem atenção; a distante e a paga, não', () => {
    const contas: ContaAPagar[] = [
      { ...luz, id: 'x', nome: 'Atrasada', dia: 2 },
      { ...luz, id: 'y', nome: 'Hoje', dia: 4 },
      { ...luz, id: 'z', nome: 'Breve', dia: 6 },
      { ...luz, id: 'w', nome: 'Longe', dia: 28 },
      { ...luz, id: 'v', nome: 'Paga', dia: 3 },
    ]
    const r = avisosDeContas(contas, [pag('v', '2026-12'), ...['x', 'y', 'z', 'w', 'v'].flatMap((id) => [pag(id, '2026-11'), pag(id, '2026-10')])], '2026-12-04')
    expect(r).toEqual({ pendentes: 3, atrasadas: 1, falta: 400, temContas: true })
  })
  it('na virada do mês, a conta do dia 2 do mês seguinte já aparece como vencendo em breve', () => {
    const r = avisosDeContas([{ ...luz, dia: 2 }], [pag('a', '2026-10'), pag('a', '2026-11'), pag('a', '2026-12')], '2026-12-31')
    expect(r.pendentes).toBe(1)
    expect(r.atrasadas).toBe(0)
  })
  it('sem contas, nada a avisar', () => {
    expect(avisosDeContas([], [], '2026-12-04')).toEqual({ pendentes: 0, atrasadas: 0, falta: 0, temContas: false })
  })
  it('conta atrasada de mês anterior conta mesmo com tudo do mês em dia', () => {
    const r = avisosDeContas([luz], [pag('a', '2026-12')], '2026-12-04')
    expect(r.atrasadas).toBe(2) // outubro e novembro sem pagamento
    expect(r.pendentes).toBe(2)
  })
})

describe('valor deste mês', () => {
  const luzAjustada: ContaAPagar = { ...luz, valoresDoMes: { '2027-01': 236.55 } }

  it('o mês ajustado vale o valor próprio; os outros, o estimado', () => {
    expect(valorNoMes(luzAjustada, '2027-01')).toBe(236.55)
    expect(valorNoMes(luzAjustada, '2027-02')).toBe(100)
    expect(valorNoMes(luz, '2027-01')).toBe(100)
  })

  it('junta os valores às contas certas e ignora os de contas que não estão na lista', () => {
    const [a, b] = comValoresDoMes([luz, ipva], [
      { contaId: 'a', competencia: '2027-01', valor: 90 },
      { contaId: 'a', competencia: '2027-02', valor: 95 },
      { contaId: 'outra', competencia: '2027-01', valor: 1 },
    ])
    expect(a.valoresDoMes).toEqual({ '2027-01': 90, '2027-02': 95 })
    expect(b.valoresDoMes).toBeUndefined()
    expect(comValoresDoMes([luz], [])[0]).toBe(luz)
  })

  it('a ocorrência do mês traz o valor do mês, o estimado da conta e a marca de ajuste; as somas usam o valor do mês', () => {
    const [jan] = ocorrenciasDoMes([luzAjustada], [], '2027-01', '2026-12-28')
    expect(jan).toMatchObject({ valorEstimado: 236.55, valorDaConta: 100, ajustadoNoMes: true })
    const [fev] = ocorrenciasDoMes([luzAjustada], [], '2027-02', '2026-12-28')
    expect(fev).toMatchObject({ valorEstimado: 100, valorDaConta: 100, ajustadoNoMes: false })
    expect(resumirContas([jan, fev]).falta).toBe(336.55)
  })

  it('conta paga soma o valor real, mesmo com o mês ajustado', () => {
    const [jan] = ocorrenciasDoMes([luzAjustada], [pag('a', '2027-01', 240)], '2027-01', '2027-01-10')
    expect(resumirContas([jan]).pago).toBe(240)
  })

  const hoje = '2026-12-28'
  it('aceita um mês em que a conta vence, ainda não pago', () => {
    expect(validarValorDoMes(luz, '2027-01', '236,55', { paga: false, hoje })).toEqual({ ok: true, valor: { acao: 'gravar', valor: 236.55 } })
    expect(validarValorDoMes(ipva, '2026-12', 1400, { paga: false, hoje })).toEqual({ ok: true, valor: { acao: 'gravar', valor: 1400 } })
  })

  it('valor igual ao estimado volta ao estimado (apaga o ajuste)', () => {
    expect(validarValorDoMes(luz, '2027-01', '100', { paga: false, hoje })).toEqual({ ok: true, valor: { acao: 'apagar' } })
  })

  it('recusa avulsa, mês sem a conta, longe demais, mês pago e valor ruim', () => {
    expect(validarValorDoMes(conserto, '2026-12', 10, { paga: false, hoje }).ok).toBe(false)
    expect(validarValorDoMes(ipva, '2027-01', 10, { paga: false, hoje }).ok).toBe(false)
    expect(validarValorDoMes(luz, '2026-09', 10, { paga: false, hoje }).ok).toBe(false)
    expect(validarValorDoMes(luz, '2028-01', 10, { paga: false, hoje }).ok).toBe(false)
    expect(validarValorDoMes(luz, '2027-12', 10, { paga: false, hoje }).ok).toBe(true)
    expect(validarValorDoMes(luz, '2027-01', 10, { paga: true, hoje })).toEqual({ ok: false, erro: 'Esta conta já está paga neste mês. O valor que vale é o do pagamento.' })
    expect(validarValorDoMes(luz, '2027-01', '0', { paga: false, hoje }).ok).toBe(false)
    expect(validarValorDoMes(luz, '2027-13', 10, { paga: false, hoje }).ok).toBe(false)
  })
})
