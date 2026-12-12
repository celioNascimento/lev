import { describe, expect, it } from 'vitest'
import { JANELA_DIAS_PAREAMENTO, candidatosParaNovo, conflitosDeConsolidacao, parearManualBanco } from './pares-manual-banco'
import type { TransacaoBruta } from './tipos'

let n = 0
// Banco (conta corrente): saída negativa, meio-dia em São Paulo.
const banco = (o: Partial<TransacaoBruta> = {}): TransacaoBruta => ({
  id: `b${++n}`, descricao: 'Pix Padaria', valor: -30, tipo: 'DEBIT', data: '2026-12-10T12:00:00-03:00', categoria: null, contaTipo: 'BANK', contaId: 'nubank', ...o,
})
// Manual (dinheiro): conta manual, só o dia.
const manual = (o: Partial<TransacaoBruta> = {}): TransacaoBruta => ({
  id: `m${++n}`, descricao: 'Padaria', valor: -30, tipo: 'DEBIT', data: '2026-12-10T12:00:00-03:00', categoria: null, contaTipo: 'BANK', contaId: 'dinheiro', manual: true, ...o,
})
const ids = (l: ReturnType<typeof parearManualBanco>) => l.map((p) => [p.manual.id, p.candidatos.map((c) => c.id)])

describe('parearManualBanco: o que é um par', () => {
  it('mesmo valor e mesmo dia, em contas diferentes, é um par', () => {
    const m = manual()
    const b = banco()
    const [par] = parearManualBanco([m, b])
    expect(par.manual).toMatchObject({ id: m.id, valor: 30, dia: '2026-12-10', direcao: 'saida' })
    expect(par.candidatos.map((c) => c.id)).toEqual([b.id])
    expect(par.candidatos[0]).toMatchObject({ mesmaConta: false, dias: 0, valor: 30, compartilhado: false, conflitos: [] })
    expect(par.ambiguo).toBe(false)
  })

  it(`aceita até ${JANELA_DIAS_PAREAMENTO} dias de diferença e recusa com ${JANELA_DIAS_PAREAMENTO + 1}`, () => {
    expect(JANELA_DIAS_PAREAMENTO).toBe(5)
    const m = manual({ data: '2026-12-05T12:00:00-03:00' })
    const dentro = banco({ data: '2026-12-10T12:00:00-03:00' })
    const fora = banco({ data: '2026-12-11T12:00:00-03:00' })
    expect(ids(parearManualBanco([m, dentro]))).toEqual([[m.id, [dentro.id]]])
    expect(parearManualBanco([m, fora])).toEqual([])
    const antes = banco({ data: '2026-11-30T12:00:00-03:00' })
    expect(parearManualBanco([m, antes])).toHaveLength(1) // 5 dias para trás também vale
  })

  it('conta o dia no fuso de São Paulo, não em UTC', () => {
    // 01:30Z do dia 10 é 22:30 do dia 09 em São Paulo: 4 dias do manual do dia 05 (em UTC seriam 5; aqui testa o limite do outro lado).
    const m = manual({ data: '2026-12-04T12:00:00-03:00' })
    const b = banco({ data: '2026-12-10T01:30:00Z' })
    expect(parearManualBanco([m, b])).toHaveLength(1) // dia local 09 -> 5 dias
    const m2 = manual({ data: '2026-12-03T12:00:00-03:00' })
    expect(parearManualBanco([m2, b])).toEqual([]) // 6 dias
  })

  it('valor diferente em um centavo não é par; centavos arredondados iguais são', () => {
    const m = manual({ valor: -30.0 })
    expect(parearManualBanco([m, banco({ valor: -30.01 })])).toEqual([])
    expect(parearManualBanco([manual({ valor: -10.1 }), banco({ valor: -10.1 + 1e-12 })])).toHaveLength(1)
  })

  it('saída não faz par com entrada de mesmo valor', () => {
    const m = manual({ valor: -30 })
    const entrada = banco({ valor: 30, tipo: 'CREDIT' })
    expect(parearManualBanco([m, entrada])).toEqual([])
  })

  it('entrada manual faz par com entrada do banco', () => {
    const m = manual({ valor: 200, tipo: 'CREDIT', descricao: 'Venda' })
    const b = banco({ valor: 200, tipo: 'CREDIT', descricao: 'Pix recebido' })
    const [par] = parearManualBanco([m, b])
    expect(par.manual.direcao).toBe('entrada')
    expect(par.candidatos.map((c) => c.id)).toEqual([b.id])
  })

  it('compra no cartão (valor positivo) faz par com gasto manual em dinheiro (valor negativo)', () => {
    const m = manual({ valor: -50 })
    const compra = banco({ contaTipo: 'CREDIT', valor: 50, contaId: 'cartao' })
    const [par] = parearManualBanco([m, compra])
    expect(par.candidatos.map((c) => c.id)).toEqual([compra.id])
    expect(par.candidatos[0].valor).toBe(50)
  })

  it('manual em cartão manual (compra positiva) faz par com saída da conta corrente', () => {
    const m = manual({ contaTipo: 'CREDIT', valor: 80, contaId: 'cartao-manual' })
    const b = banco({ valor: -80 })
    expect(ids(parearManualBanco([m, b]))).toEqual([[m.id, [b.id]]])
  })

  it('lançamento importado conta como "do banco"', () => {
    const m = manual()
    const imp = banco({ importada: true } as Partial<TransacaoBruta>)
    expect(parearManualBanco([m, imp])).toHaveLength(1)
  })

  it('dois lançamentos do banco, ou dois manuais, não fazem par entre si', () => {
    expect(parearManualBanco([banco(), banco()])).toEqual([])
    expect(parearManualBanco([manual(), manual()])).toEqual([])
  })
})

describe('parearManualBanco: vários candidatos', () => {
  it('a mesma conta vem primeiro; depois o dia mais próximo; marca como ambíguo', () => {
    const m = manual({ contaId: 'nubank', data: '2026-12-08T12:00:00-03:00' })
    const perto = banco({ contaId: 'xp', data: '2026-12-08T12:00:00-03:00' })
    const mesmaContaLonge = banco({ contaId: 'nubank', data: '2026-12-12T12:00:00-03:00' })
    const longe = banco({ contaId: 'xp', data: '2026-12-11T12:00:00-03:00' })
    const [par] = parearManualBanco([m, longe, perto, mesmaContaLonge])
    expect(par.candidatos.map((c) => c.id)).toEqual([mesmaContaLonge.id, perto.id, longe.id])
    expect(par.candidatos.map((c) => c.mesmaConta)).toEqual([true, false, false])
    expect(par.ambiguo).toBe(true)
  })

  it('o resultado não depende da ordem em que as transações chegam', () => {
    const m = manual()
    const a = banco({ data: '2026-12-09T12:00:00-03:00' })
    const b = banco({ data: '2026-12-11T12:00:00-03:00' })
    const um = parearManualBanco([m, a, b]).map((p) => p.candidatos.map((c) => c.id))
    const outro = parearManualBanco([b, a, m]).map((p) => p.candidatos.map((c) => c.id))
    expect(um).toEqual(outro)
  })

  it('marca como compartilhado o do banco que dois manuais disputam', () => {
    const m1 = manual({ descricao: 'Café 1' })
    const m2 = manual({ descricao: 'Café 2' })
    const b = banco()
    const pares = parearManualBanco([m1, m2, b])
    expect(pares).toHaveLength(2)
    expect(pares.every((p) => p.candidatos[0].compartilhado)).toBe(true)
  })

  it('lista do mais recente ao mais antigo', () => {
    const velho = manual({ data: '2026-12-01T12:00:00-03:00' })
    const novo = manual({ data: '2026-12-10T12:00:00-03:00', valor: -45 })
    const bVelho = banco({ data: '2026-12-01T12:00:00-03:00' })
    const bNovo = banco({ data: '2026-12-10T12:00:00-03:00', valor: -45 })
    expect(parearManualBanco([velho, bVelho, novo, bNovo]).map((p) => p.manual.id)).toEqual([novo.id, velho.id])
  })
})

describe('parearManualBanco: o que fica de fora', () => {
  it('pagamento de fatura, transferência entre contas suas e investimento', () => {
    const m = manual({ valor: -500 })
    expect(parearManualBanco([m, banco({ valor: -500, descricao: 'Pagamento de fatura' })])).toEqual([])
    expect(parearManualBanco([m, banco({ valor: -500, categoria: 'Same person transfer' })])).toEqual([])
  })

  it('lançamento escondido de quem lê (reservada), parte de divisão e valor estimado em moeda estrangeira', () => {
    const m = manual()
    expect(parearManualBanco([m, banco({ reservada: true })])).toEqual([])
    expect(parearManualBanco([m, banco({ parte: { origemId: 'x', ordem: 0, de: 2, grupo: 'Mercado', sub: null, natureza: 'gasto' } })])).toEqual([])
    expect(parearManualBanco([m, banco({ moeda: 'USD', estimativa: { moeda: 'USD', original: 6, cotacao: 5 } })])).toEqual([])
    expect(parearManualBanco([manual({ reservada: true }), banco()])).toEqual([])
  })

  it('valor zerado não faz par', () => {
    expect(parearManualBanco([manual({ valor: 0 }), banco({ valor: 0 })])).toEqual([])
  })

  it('par já recusado ("São dois") não volta, mas outro candidato continua', () => {
    const m = manual()
    const a = banco()
    const b = banco({ data: '2026-12-11T12:00:00-03:00' })
    const r = parearManualBanco([m, a, b], { recusados: [{ manualId: m.id, bancoId: a.id }] })
    expect(ids(r)).toEqual([[m.id, [b.id]]])
    expect(parearManualBanco([m, a], { recusados: [{ manualId: m.id, bancoId: a.id }] })).toEqual([])
  })

  it('recusa de um manual não vale para outro manual de mesmo valor', () => {
    const m1 = manual()
    const m2 = manual()
    const b = banco()
    const r = parearManualBanco([m1, m2, b], { recusados: [{ manualId: m1.id, bancoId: b.id }] })
    expect(r.map((p) => p.manual.id)).toEqual([m2.id])
  })

  it('manual já ligado a uma conta a pagar e banco que já absorveu um manual', () => {
    const m = manual()
    const b = banco()
    expect(parearManualBanco([m, b], { manuaisLigados: new Set([m.id]) })).toEqual([])
    expect(parearManualBanco([m, b], { bancoLigados: new Set([b.id]) })).toEqual([])
  })

  it('regra da pessoa que faz a saída virar renda não a tira da busca (continua sendo entrada ou gasto)', () => {
    const m = manual({ valor: 100, tipo: 'CREDIT', renda: true })
    const b = banco({ valor: 100, tipo: 'CREDIT', renda: true })
    expect(parearManualBanco([m, b])).toHaveLength(1)
  })
})

describe('conflitosDeConsolidacao', () => {
  const projeto = (projetoId: string, itemId: string | null = null) => ({ projetoId, itemId })
  const veiculo = (veiculoId: string, tipo = 'combustivel') => ({ veiculoId, tipo, foraDaMedia: false, gastoId: 'g' }) as unknown as NonNullable<TransacaoBruta['veiculo']>
  const parte = [{ grupo: 'Mercado', sub: null, natureza: 'gasto' as const, valor: 10 }]

  it('sem nada a resolver, lista vazia', () => {
    expect(conflitosDeConsolidacao(manual(), banco())).toEqual([])
    // marcas só de um lado são herdadas, não conflitam
    expect(conflitosDeConsolidacao(manual({ projeto: projeto('p1') }), banco())).toEqual([])
    expect(conflitosDeConsolidacao(manual({ veiculo: veiculo('v1') }), banco())).toEqual([])
    expect(conflitosDeConsolidacao(manual(), banco({ projeto: projeto('p1') }))).toEqual([])
  })

  it('divisão em qualquer um dos lados', () => {
    expect(conflitosDeConsolidacao(manual({ divisao: parte }), banco())).toEqual(['divisao'])
    expect(conflitosDeConsolidacao(manual(), banco({ divisao: parte }))).toEqual(['divisao'])
  })

  it('escondido por um tempo (presente oculto) em qualquer um dos lados', () => {
    expect(conflitosDeConsolidacao(manual({ ocultaAte: '2026-12-25' }), banco())).toEqual(['oculta'])
    expect(conflitosDeConsolidacao(manual(), banco({ ocultaAte: '2026-12-25' }))).toEqual(['oculta'])
  })

  it('projeto diferente conflita; o mesmo projeto e item não', () => {
    expect(conflitosDeConsolidacao(manual({ projeto: projeto('p1') }), banco({ projeto: projeto('p2') }))).toEqual(['projeto_diferente'])
    expect(conflitosDeConsolidacao(manual({ projeto: projeto('p1', 'i1') }), banco({ projeto: projeto('p1', 'i2') }))).toEqual(['projeto_diferente'])
    expect(conflitosDeConsolidacao(manual({ projeto: projeto('p1', 'i1') }), banco({ projeto: projeto('p1', 'i1') }))).toEqual([])
  })

  it('veículo diferente conflita; o mesmo veículo e tipo não', () => {
    expect(conflitosDeConsolidacao(manual({ veiculo: veiculo('v1') }), banco({ veiculo: veiculo('v2') }))).toEqual(['veiculo_diferente'])
    expect(conflitosDeConsolidacao(manual({ veiculo: veiculo('v1', 'ipva') }), banco({ veiculo: veiculo('v1', 'combustivel') }))).toEqual(['veiculo_diferente'])
    expect(conflitosDeConsolidacao(manual({ veiculo: veiculo('v1') }), banco({ veiculo: veiculo('v1') }))).toEqual([])
  })

  it('projeto de um lado e veículo do outro não valem juntos', () => {
    expect(conflitosDeConsolidacao(manual({ projeto: projeto('p1') }), banco({ veiculo: veiculo('v1') }))).toEqual(['projeto_e_veiculo'])
    expect(conflitosDeConsolidacao(manual({ veiculo: veiculo('v1') }), banco({ projeto: projeto('p1') }))).toEqual(['projeto_e_veiculo'])
  })

  it('fatura escolhida diferente nos dois lados', () => {
    expect(conflitosDeConsolidacao(manual({ faturaAjustada: true, faturaMes: '2026-12' }), banco({ faturaAjustada: true, faturaMes: '2027-01' }))).toEqual(['fatura_diferente'])
    expect(conflitosDeConsolidacao(manual({ faturaAjustada: true, faturaMes: '2026-12' }), banco({ faturaAjustada: true, faturaMes: '2026-12' }))).toEqual([])
    expect(conflitosDeConsolidacao(manual({ faturaAjustada: true, faturaMes: '2026-12' }), banco({ faturaMes: '2027-01' }))).toEqual([])
  })

  it('o par traz os conflitos de cada candidato', () => {
    const m = manual({ divisao: parte })
    const limpo = banco({ data: '2026-12-11T12:00:00-03:00' })
    const sujo = banco({ ocultaAte: '2026-12-25' })
    const [par] = parearManualBanco([m, sujo, limpo])
    expect(par.candidatos.find((c) => c.id === sujo.id)?.conflitos).toEqual(['divisao', 'oculta'])
    expect(par.candidatos.find((c) => c.id === limpo.id)?.conflitos).toEqual(['divisao'])
  })
})

describe('candidatosParaNovo (formulário de lançar à mão)', () => {
  it('acha o que o banco já trouxe, com a mesma regra de valor, sentido e dias', () => {
    const b = banco({ valor: -45.9, data: '2026-12-08T12:00:00-03:00' })
    expect(candidatosParaNovo({ tipo: 'gasto', valor: 45.9, dia: '2026-12-10' }, [b]).map((c) => c.id)).toEqual([b.id])
    expect(candidatosParaNovo({ tipo: 'entrada', valor: 45.9, dia: '2026-12-10' }, [b])).toEqual([])
    expect(candidatosParaNovo({ tipo: 'gasto', valor: 45.91, dia: '2026-12-10' }, [b])).toEqual([])
    expect(candidatosParaNovo({ tipo: 'gasto', valor: 45.9, dia: '2026-12-14' }, [b])).toEqual([]) // 6 dias
  })

  it('a conta escolhida passa na frente quando há mais de um', () => {
    const xp = banco({ contaId: 'xp' })
    const nu = banco({ contaId: 'nubank', data: '2026-12-12T12:00:00-03:00' })
    const r = candidatosParaNovo({ tipo: 'gasto', valor: 30, dia: '2026-12-10', contaId: 'nubank' }, [xp, nu])
    expect(r.map((c) => c.id)).toEqual([nu.id, xp.id])
    expect(r.map((c) => c.mesmaConta)).toEqual([true, false])
  })

  it('só olha o que veio do banco (outro lançamento manual não é aviso)', () => {
    expect(candidatosParaNovo({ tipo: 'gasto', valor: 30, dia: '2026-12-10' }, [manual()])).toEqual([])
  })

  it('valor e data inválidos não procuram nada', () => {
    const b = banco()
    expect(candidatosParaNovo({ tipo: 'gasto', valor: 0, dia: '2026-12-10' }, [b])).toEqual([])
    expect(candidatosParaNovo({ tipo: 'gasto', valor: Number.NaN, dia: '2026-12-10' }, [b])).toEqual([])
    expect(candidatosParaNovo({ tipo: 'gasto', valor: 30, dia: 'ontem' }, [b])).toEqual([])
  })
})
