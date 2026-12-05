import { describe, expect, it } from 'vitest'
import { conferirFatura, datasDaFatura } from './fatura-exata'
import type { ConfigFatura } from './fatura'
import type { TransacaoBruta } from './tipos'

const CFG: ConfigFatura = { fechamento: null, vencimento: 7 }
let n = 0
const compra = (valor: number, dia: string, o: Partial<TransacaoBruta> = {}): TransacaoBruta => ({
  id: `c${++n}`, descricao: `Compra ${n}`, valor, tipo: 'DEBIT', data: `${dia}T15:00:00-03:00`, categoria: 'Shopping', contaTipo: 'CREDIT', ...o,
})
const dig = (total: number) => ({ total, fechamento: null, vencimento: null })

describe('datasDaFatura', () => {
  it('fecha no último dia do mês anterior e vence dia 7', () => {
    expect(datasDaFatura('2026-12', CFG)).toEqual({ fechamento: '2026-11-30', vencimento: '2026-12-07' })
  })
  it('fechamento depois do vencimento (dia 25, vence dia 7): fecha no mês anterior; antes (dia 1, vence dia 7): fecha no mesmo mês', () => {
    expect(datasDaFatura('2026-12', { fechamento: 25, vencimento: 7 })).toEqual({ fechamento: '2026-11-25', vencimento: '2026-12-07' })
    expect(datasDaFatura('2026-12', { fechamento: 1, vencimento: 7 })).toEqual({ fechamento: '2026-12-01', vencimento: '2026-12-07' })
  })
})

describe('conferirFatura', () => {
  const dados = [
    compra(100, '2026-11-10'),
    compra(50.5, '2026-11-20'),
    compra(-20, '2026-11-21', { descricao: 'Estorno', tipo: 'CREDIT' }),
    compra(30, '2026-10-29'), // fatura de novembro
    compra(80, '2026-12-02'), // fatura de janeiro
    compra(60, '2026-11-29', { id: 'limite' }),
    t_pag(),
  ]
  function t_pag(): TransacaoBruta {
    return compra(-500, '2026-11-05', { descricao: 'Pagamento recebido', tipo: 'CREDIT', categoria: 'Credit card payment' })
  }

  it('soma as compras da fatura (estorno abate; pagamento fica fora)', () => {
    const c = conferirFatura(dados, '2026-12', '2026-11-28', CFG, null, false)
    expect(c.soma).toBe(190.5)
    expect(c.situacao).toBe('sem_total')
    expect(c.diferenca).toBeNull()
    expect(c.compras).toHaveLength(4)
  })
  it('total do app igual à soma: confere', () => {
    const c = conferirFatura(dados, '2026-12', '2026-11-28', CFG, dig(190.5), false)
    expect(c).toMatchObject({ situacao: 'confere', diferenca: 0 })
  })
  it('app maior que o Levia: falta; marca a compra vizinha que fecha a diferença', () => {
    const c = conferirFatura(dados, '2026-12', '2026-11-28', CFG, dig(270.5), false)
    expect(c).toMatchObject({ situacao: 'falta', diferenca: 80 })
    expect(c.vizinhas.find((v) => v.valor === 80)?.fechaDiferenca).toBe(true)
    expect(c.vizinhas.find((v) => v.valor === 30)?.fechaDiferenca).toBe(false)
  })
  it('app menor que o Levia: sobra; marca a compra daqui que fecha a diferença', () => {
    const c = conferirFatura(dados, '2026-12', '2026-11-28', CFG, dig(130.5), false)
    expect(c).toMatchObject({ situacao: 'sobra', diferenca: -60 })
    expect(c.compras.find((i) => i.id === 'limite')?.fechaDiferenca).toBe(true)
  })
  it('a escolha da pessoa vence a regra automática', () => {
    const mudada = dados.map((t) => (t.id === 'limite' ? { ...t, faturaMes: '2027-01', faturaAjustada: true } : t))
    const c = conferirFatura(mudada, '2026-12', '2026-11-28', CFG, dig(130.5), false)
    expect(c.soma).toBe(130.5)
    expect(c.situacao).toBe('confere')
    expect(conferirFatura(mudada, '2027-01', '2026-11-28', CFG, null, false).compras.find((i) => i.id === 'limite')?.ajustada).toBe(true)
  })
  it('status: aberta antes do fechamento, fechada depois, paga quando houve pagamento', () => {
    expect(conferirFatura(dados, '2026-12', '2026-11-28', CFG, null, false).status).toBe('aberta')
    expect(conferirFatura(dados, '2026-12', '2026-11-30', CFG, null, false).status).toBe('fechada')
    expect(conferirFatura(dados, '2026-12', '2026-12-01', CFG, null, false).status).toBe('fechada')
    expect(conferirFatura(dados, '2026-12', '2026-12-08', CFG, null, true).status).toBe('paga')
  })
  it('usa o fechamento e o vencimento digitados, e ignora compras de conta do banco', () => {
    const c = conferirFatura([...dados, compra(-999, '2026-11-12', { contaTipo: 'BANK' })], '2026-12', '2026-11-28', CFG, { total: 1, fechamento: '2026-12-02', vencimento: '2026-12-10' }, false)
    expect(c).toMatchObject({ fechamento: '2026-12-02', vencimento: '2026-12-10', soma: 190.5 })
  })
  it('o fechamento digitado decide quais compras entram: a de 01/12 entra em dezembro se a fatura fechou em 02/12', () => {
    const com = [...dados, compra(10, '2026-12-01')]
    expect(conferirFatura(com, '2026-12', '2026-11-28', CFG, null, false).soma).toBe(190.5)
    expect(conferirFatura(com, '2026-12', '2026-11-28', CFG, { total: 1, fechamento: '2026-12-02', vencimento: null }, false).soma).toBe(200.5)
  })
  it('a compra feita no dia do fechamento vai para a próxima fatura', () => {
    const c = conferirFatura([compra(40, '2026-11-30')], '2026-12', '2026-11-28', CFG, null, false)
    expect(c.soma).toBe(0)
    expect(conferirFatura([compra(40, '2026-11-30')], '2027-01', '2026-11-28', CFG, null, false).soma).toBe(40)
  })
})
