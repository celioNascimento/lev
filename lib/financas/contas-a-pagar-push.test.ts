import { describe, expect, it } from 'vitest'
import type { PagamentoConta } from './contas-a-pagar'
import { itensDaPessoa, itensDeAviso, montarAviso, NOMES_POR_GRUPO, type ContaComCasa, type ItemDeAviso } from './contas-a-pagar-push'

const conta = (o: Partial<ContaComCasa> & { id: string; nome: string }): ContaComCasa => ({
  casaId: 'familia',
  grupo: 'Moradia',
  sub: null,
  recorrencia: 'mensal',
  dia: 10,
  mes: null,
  dataAvulsa: null,
  valorEstimado: 100,
  inicio: '2026-12',
  fim: null,
  noCartao: false,
  transacaoOrigemId: null,
  ...o,
})
const paga = (contaId: string, competencia: string): PagamentoConta => ({ contaId, competencia, valorReal: 100, pagoEm: `${competencia}-05`, forma: 'banco', transacaoId: null })
const item = (nome: string, quando: ItemDeAviso['quando'], casaId = 'familia'): ItemDeAviso => ({ contaId: nome, casaId, nome, valor: 100, quando })

describe('itensDeAviso', () => {
  it('avisa no dia do vencimento, na véspera e quando está atrasada', () => {
    const contas = [conta({ id: 'luz', nome: 'Luz', dia: 10 }), conta({ id: 'agua', nome: 'Água', dia: 11 }), conta({ id: 'net', nome: 'Internet', dia: 5 })]
    const r = itensDeAviso(contas, [], '2026-12-10')
    expect(r.map((i) => [i.nome, i.quando])).toEqual(expect.arrayContaining([['Luz', 'hoje'], ['Água', 'amanha'], ['Internet', 'atrasada']]))
    expect(r).toHaveLength(3)
  })

  it('não avisa de conta paga, nem de conta que vence só daqui a 2 dias ou mais', () => {
    const contas = [conta({ id: 'luz', nome: 'Luz', dia: 10 }), conta({ id: 'gas', nome: 'Gás', dia: 12 })]
    expect(itensDeAviso(contas, [paga('luz', '2026-12')], '2026-12-10')).toEqual([])
  })

  it('conta atrasada de mês anterior continua avisando todo dia', () => {
    const contas = [conta({ id: 'aluguel', nome: 'Aluguel', dia: 5, inicio: '2026-10' })]
    const r = itensDeAviso(contas, [paga('aluguel', '2026-10')], '2026-12-20')
    // novembro e dezembro não pagos: o aviso junta pelo nome depois, mas ambos contam como atrasada
    expect(r.every((i) => i.quando === 'atrasada')).toBe(true)
    expect(r.length).toBe(2)
  })

  it('na virada do mês, a véspera olha o mês seguinte', () => {
    const contas = [conta({ id: 'luz', nome: 'Luz', dia: 1 })]
    const r = itensDeAviso(contas, [], '2026-12-31')
    expect(r.map((i) => [i.nome, i.quando])).toContainEqual(['Luz', 'amanha'])
  })

  it('conta avulsa e anual só avisam no mês certo', () => {
    const contas = [
      conta({ id: 'ipva', nome: 'IPVA', recorrencia: 'anual', dia: 11, mes: 12 }),
      conta({ id: 'seguro', nome: 'Seguro', recorrencia: 'anual', dia: 11, mes: 3 }),
      conta({ id: 'multa', nome: 'Multa', recorrencia: 'avulsa', dia: null, dataAvulsa: '2026-12-10' }),
    ]
    const r = itensDeAviso(contas, [], '2026-12-10')
    expect(r.map((i) => [i.nome, i.quando]).sort()).toEqual([['IPVA', 'amanha'], ['Multa', 'hoje']])
  })

  it('guarda a casa de cada conta', () => {
    const r = itensDeAviso([conta({ id: 'a', nome: 'A', casaId: 'pessoal-celio', dia: 10 })], [], '2026-12-10')
    expect(r).toEqual([{ contaId: 'a', casaId: 'pessoal-celio', nome: 'A', valor: 100, quando: 'hoje' }])
  })
})

describe('montarAviso', () => {
  it('sem itens, não há aviso', () => {
    expect(montarAviso([])).toBeNull()
  })

  it('usa só o nome da conta, nunca valor, e vai para a aba Pagar', () => {
    const a = montarAviso([item('Luz', 'hoje')])!
    expect(a.corpo).toBe('Vence hoje: Luz')
    expect(a.corpo).not.toMatch(/R\$|\d/)
    expect(a.url).toBe('/contas/pagar')
    expect(a.titulo).toBe('Contas a pagar')
  })

  it('junta os momentos num aviso só, atrasadas primeiro, e usa o plural certo', () => {
    const a = montarAviso([item('Luz', 'hoje'), item('Água', 'hoje'), item('Internet', 'amanha'), item('Aluguel', 'atrasada')])!
    expect(a.corpo).toBe('Atrasada: Aluguel · Vencem hoje: Água, Luz · Vence amanhã: Internet')
  })

  it('limita os nomes e conta o resto', () => {
    const nomes = ['A', 'B', 'C', 'D', 'E']
    const a = montarAviso(nomes.map((n) => item(n, 'atrasada')))!
    expect(NOMES_POR_GRUPO).toBe(3)
    expect(a.corpo).toBe('Atrasadas: A, B, C e mais 2')
  })

  it('não repete o mesmo nome (mesma conta atrasada em dois meses)', () => {
    const a = montarAviso([item('Aluguel', 'atrasada'), item('Aluguel', 'atrasada')])!
    expect(a.corpo).toBe('Atrasada: Aluguel')
  })
})

describe('itensDaPessoa', () => {
  const todos = [item('Luz', 'hoje', 'familia'), item('Academia', 'hoje', 'pessoal-celio'), item('Curso', 'hoje', 'pessoal-gih')]

  it('a família avisa os dois; o espaço Meu avisa só o dono', () => {
    expect(itensDaPessoa(todos, ['familia', 'pessoal-celio']).map((i) => i.nome)).toEqual(['Luz', 'Academia'])
    expect(itensDaPessoa(todos, ['familia', 'pessoal-gih']).map((i) => i.nome)).toEqual(['Luz', 'Curso'])
  })

  it('quem não é de casa nenhuma não recebe nada', () => {
    expect(itensDaPessoa(todos, [])).toEqual([])
  })
})

describe('montarAviso com valor', () => {
  it('sem pedir valor, o aviso continua só com os nomes', () => {
    expect(montarAviso([item('Luz', 'hoje')])?.corpo).toBe('Vence hoje: Luz')
  })

  it('com valor, cada nome leva o valor estimado', () => {
    const itens = [{ ...item('Luz', 'hoje'), valor: 120 }, { ...item('Água', 'hoje'), valor: 80.5 }, { ...item('Aluguel', 'atrasada'), valor: 1500 }]
    expect(montarAviso(itens, true)?.corpo).toBe('Atrasada: Aluguel R$ 1.500,00 · Vencem hoje: Água R$ 80,50, Luz R$ 120,00')
  })

  it('a mesma conta em duas casas com o mesmo valor aparece uma vez só', () => {
    const itens = [item('Luz', 'hoje', 'familia'), item('Luz', 'hoje', 'pessoal-celio')]
    expect(montarAviso(itens, true)?.corpo).toBe('Vence hoje: Luz R$ 100,00')
  })
})
