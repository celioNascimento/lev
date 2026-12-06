import { describe, expect, it } from 'vitest'
import { montarExtrato } from './extrato'
import type { TransacaoBruta } from './tipos'

let n = 0
const tx = (o: Partial<TransacaoBruta>): TransacaoBruta => ({
  id: `t${n++}`, descricao: 'X', valor: -10, tipo: 'DEBIT', data: '2026-11-05T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK', ...o,
})

const dados = [
  tx({ id: 'a', descricao: 'MERCADO', valor: -100, data: '2026-11-03T15:00:00Z' }),
  tx({ id: 'b', descricao: 'SALARIO', valor: 1000, tipo: 'CREDIT', categoria: 'Salary', data: '2026-11-03T16:00:00Z' }),
  tx({ id: 'c', descricao: 'PGTO FATURA', valor: -300, categoria: 'Credit card payment', data: '2026-11-07T15:00:00Z' }),
  tx({ id: 'd', descricao: 'FARMACIA', valor: -50, categoria: 'Pharmacy', data: '2026-11-10T15:00:00Z' }),
]

describe('montarExtrato: hora', () => {
  it('cada linha traz a hora local; lançamento manual não tem', () => {
    const e = montarExtrato([tx({ id: 'h1', data: '2026-11-29T01:16:17Z' }), tx({ id: 'h2', manual: true, data: '2026-11-29T12:00:00Z' })], '2026-11', null)
    const linhas = e.dias.flatMap((d) => d.linhas)
    expect(linhas.find((l) => l.id === 'h1')?.hora).toBe('22:16')
    expect(linhas.find((l) => l.id === 'h2')?.hora).toBeNull()
  })
})

describe('montarExtrato', () => {
  it('agrupa por dia, do mais recente ao mais antigo, e soma entradas e saídas', () => {
    const e = montarExtrato(dados, '2026-11', 550)
    expect(e.dias.map((d) => d.dia)).toEqual(['2026-11-10', '2026-11-07', '2026-11-03'])
    expect(e.entrou).toBe(1000)
    expect(e.saiu).toBe(450)
    expect(e.dias[2].total).toBe(900)
  })
  it('calcula o saldo do fim de cada dia a partir do saldo de hoje', () => {
    const e = montarExtrato(dados, '2026-11', 550)
    expect(e.dias.map((d) => d.saldoFinal)).toEqual([550, 600, 900])
  })
  it('sem saldo conhecido, não inventa o saldo do dia', () => {
    expect(montarExtrato(dados, '2026-11', null).dias[0].saldoFinal).toBeNull()
  })
  it('só gasto pode ter a categoria corrigida; o resto vem marcado', () => {
    const l = montarExtrato(dados, '2026-11', 550).dias.flatMap((d) => d.linhas)
    expect(l.find((x) => x.id === 'a')).toMatchObject({ editavel: true, aviso: null, grupo: 'Mercado' })
    expect(l.find((x) => x.id === 'b')).toMatchObject({ editavel: false, aviso: 'Entrada' })
    expect(l.find((x) => x.id === 'c')).toMatchObject({ editavel: false })
    expect(l.find((x) => x.id === 'c')?.aviso).toMatch(/não conta como gasto/)
  })
  it('usa a correção de categoria da pessoa', () => {
    const e = montarExtrato(dados, '2026-11', 550, [{ grupo: 'Padaria', transacaoId: 'a' }])
    expect(e.dias.flatMap((d) => d.linhas).find((x) => x.id === 'a')?.grupo).toBe('Padaria')
  })
  it('mostra só o mês pedido, mas usa as movimentações seguintes para o saldo', () => {
    const e = montarExtrato([...dados, tx({ descricao: 'DEZ', valor: -20, data: '2026-12-02T15:00:00Z' })], '2026-11', 530)
    expect(e.dias.map((d) => d.dia)).toEqual(['2026-11-10', '2026-11-07', '2026-11-03'])
    expect(e.dias[0].saldoFinal).toBe(550)
  })
})

describe('dinheiro da casa no extrato', () => {
  const base = { id: 'x', valor: -50, tipo: 'DEBIT' as const, data: '2026-11-14T15:00:00Z', categoria: 'Transfers', contaTipo: 'BANK' as const }
  it('Pix comum pode ser marcado e mostra o nome da pessoa', () => {
    const e = montarExtrato([{ ...base, descricao: 'Transferência enviada pelo Pix|Giselle G' }], '2026-11', null)
    const l = e.dias[0].linhas[0]
    expect(l).toMatchObject({ marcavel: true, interna: null, saida: true, pessoa: 'Giselle G' })
  })
  it('marcada: vira entre contas suas, com aviso próprio, e continua desmarcável', () => {
    const e = montarExtrato([{ ...base, descricao: 'Transferência enviada pelo Pix|Giselle G', categoria: 'Same person transfer', interna: 'pessoa' }], '2026-11', null)
    const l = e.dias[0].linhas[0]
    expect(l).toMatchObject({ marcavel: true, interna: 'pessoa', natureza: 'transferencia_propria', aviso: 'Pix para a casa: não conta como gasto' })
  })
  it('lançamento manual, cartão e pagamento de fatura não oferecem a marca', () => {
    const manual = montarExtrato([{ ...base, descricao: 'Padaria', manual: true }], '2026-11', null).dias[0].linhas[0]
    const cartao = montarExtrato([{ ...base, descricao: 'Mercado', valor: 50, contaTipo: 'CREDIT' }], '2026-11', null).dias[0].linhas[0]
    const fatura = montarExtrato([{ ...base, descricao: 'Pagamento de fatura' }], '2026-11', null).dias[0].linhas[0]
    expect([manual.marcavel, cartao.marcavel, fatura.marcavel]).toEqual([false, false, false])
  })

  it('transferência da mesma pessoa recebe categoria de renda; a marca antiga "É renda" continua valendo (entrada com o aviso "Renda")', () => {
    const sal = { id: 's', descricao: 'Transferência Recebida|CELIO ROBERTO R', valor: 2969.23, tipo: 'CREDIT' as const, data: '2026-11-05T15:00:00Z', categoria: 'Same person transfer', contaTipo: 'BANK' as const }
    const [antes] = montarExtrato([sal], '2026-11', null).dias[0].linhas
    expect(antes).toMatchObject({ editavelRenda: true, natureza: 'transferencia_propria' })
    const [depois] = montarExtrato([{ ...sal, renda: true }], '2026-11', null).dias[0].linhas
    expect(depois).toMatchObject({ editavelRenda: true, natureza: 'entrada', aviso: 'Renda' })
  })
  it('"Não foi gasto?" não aparece em entrada nova; já marcada, continua aparecendo para poder desfazer', () => {
    const pix = { id: 'p', descricao: 'Transferência Recebida|Maria Souza', valor: 100, tipo: 'CREDIT' as const, data: '2026-11-05T15:00:00Z', categoria: 'Transfer', contaTipo: 'BANK' as const }
    expect(montarExtrato([pix], '2026-11', null).dias[0].linhas[0].marcavel).toBe(false)
    expect(montarExtrato([{ ...pix, interna: 'marca' }], '2026-11', null).dias[0].linhas[0].marcavel).toBe(true)
  })
})

describe('montarExtrato: categoria de renda', () => {
  const entrada = (o: Partial<TransacaoBruta> = {}) => tx({ id: 'e1', descricao: 'EMPRESA X', valor: 3000, tipo: 'CREDIT', categoria: 'Transfers', data: '2026-11-05T15:00:00Z', ...o })
  const um = (t: TransacaoBruta, regras: Parameters<typeof montarExtrato>[3] = []) => montarExtrato([t], '2026-11', null, regras).dias[0].linhas[0]

  it('entrada traz "Sem categoria" e pode receber categoria de renda; gasto não', () => {
    expect(um(entrada())).toMatchObject({ categoriaRenda: 'Sem categoria', editavelRenda: true, editavel: false })
    expect(um(tx({ id: 'g', valor: -5, categoria: 'Shopping' }))).toMatchObject({ categoriaRenda: null, editavelRenda: false, editavel: true })
  })

  it('a categoria escolhida aparece na linha', () => {
    expect(um(entrada(), [{ grupo: 'Salário', contem: 'empresa x', natureza: 'renda' }]).categoriaRenda).toBe('Salário')
  })

  it('transferência da mesma pessoa ainda não marcada aceita categoria de renda (que a marca como renda)', () => {
    const sal = entrada({ id: 's', categoria: 'Same person transfer' })
    expect(um(sal)).toMatchObject({ natureza: 'transferencia_propria', categoriaRenda: null, editavelRenda: true })
    expect(um(sal, [{ grupo: 'Salário', transacaoId: 's', natureza: 'renda' }])).toMatchObject({ natureza: 'entrada', categoriaRenda: 'Salário', editavelRenda: true })
  })

  it('cartão, pagamento de fatura e resgate de investimento não aceitam categoria de renda', () => {
    expect(um(tx({ id: 'c', contaTipo: 'CREDIT', valor: -50, tipo: 'CREDIT' })).editavelRenda).toBe(false)
    expect(um(entrada({ id: 'p', categoria: 'Credit card payment' })).editavelRenda).toBe(false)
    expect(um(entrada({ id: 'i', categoria: 'Investments' })).editavelRenda).toBe(false)
  })
})

describe('extrato: lançamento dividido', () => {
  it('mostra as partes na linha do lançamento inteiro e não muda o total', () => {
    const inteira: TransacaoBruta = {
      id: 'x1',
      descricao: 'Transferência Célio',
      valor: 4775.45,
      tipo: 'CREDIT',
      data: '2026-11-29T00:40:26.991Z',
      categoria: 'Same person transfer',
      contaTipo: 'BANK',
      renda: true,
      divisao: [{ grupo: 'Salário', sub: null, natureza: 'renda', valor: 3000 }, { grupo: '13º salário', sub: null, natureza: 'renda', valor: 1775.45 }],
    }
    const e = montarExtrato([inteira], '2026-11', null)
    const linha = e.dias[0].linhas[0]
    expect(linha.divisao).toHaveLength(2)
    expect(linha.dividivel).toBe(true)
    expect(linha.fluxo).toBe(4775.45)
    expect(e.entrou).toBe(4775.45)
  })
  it('compra interna ou pagamento de fatura não é divisível', () => {
    const pag: TransacaoBruta = { id: 'p1', descricao: 'Pagamento de fatura', valor: -500, tipo: 'DEBIT', data: '2026-11-10T12:00:00Z', categoria: 'Credit card payment', contaTipo: 'BANK' }
    expect(montarExtrato([pag], '2026-11', null).dias[0].linhas[0].dividivel).toBe(false)
  })
})

describe('extrato: gasto que pode virar conta a pagar', () => {
  const base = { id: 'x', descricao: 'ENEL', valor: -118.4, tipo: 'DEBIT' as const, data: '2026-11-14T15:00:00Z', categoria: 'Electricity', contaTipo: 'BANK' as const }
  const linha = (t: Partial<TransacaoBruta>) => montarExtrato([{ ...base, ...t }], '2026-11', 0).dias[0].linhas[0]
  it('diz o tipo do lançamento e a subcategoria', () => {
    expect(linha({})).toMatchObject({ contavel: 'corrente', sub: 'Energia' })
    expect(linha({ manual: true })).toMatchObject({ contavel: 'manual' })
    expect(linha({ contaTipo: 'CREDIT', valor: 118.4 })).toMatchObject({ contavel: 'cartao' })
  })
  it('entrada, interna, escondida, oculta e dividida não viram conta', () => {
    expect(linha({ valor: 500, tipo: 'CREDIT', categoria: 'Salary' }).contavel).toBeNull()
    expect(linha({ interna: 'marca' }).contavel).toBeNull()
    expect(linha({ reservada: true }).contavel).toBeNull()
    expect(linha({ ocultaAte: '2026-12-25' }).contavel).toBeNull()
    expect(linha({ divisao: [{ grupo: 'Moradia', sub: null, valor: 60 }, { grupo: 'Outros', sub: null, valor: 58.4 }] as never }).contavel).toBeNull()
  })
})
