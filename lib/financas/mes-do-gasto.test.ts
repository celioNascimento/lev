import { describe, expect, it } from 'vitest'
import { resumoCaixa } from './caixa'
import { classificar } from './classificar'
import { montarExtrato } from './extrato'
import { gastosDaCategoria } from './gastos-categoria'
import { mesDoGastoValido, opcoesDeMesDoGasto, podeMoverMes } from './mes-do-gasto'
import { resumoDoMes } from './resumo-mes'
import type { TransacaoBruta } from './tipos'

// Caso real: viagem de novembro, paga por Pix em 06/12.
const pix = (o: Partial<TransacaoBruta> = {}): TransacaoBruta => ({
  id: 'pix', descricao: 'Pix enviado | Agência de viagens', valor: -1500, tipo: 'DEBIT', data: '2026-12-06T15:00:00Z', categoria: 'Travel', contaTipo: 'BANK', ...o,
})
const movido = pix({ mesCompetencia: '2026-11' })
const CFG = { fechamento: null, vencimento: 7 }

describe('mês do gasto: relatórios usam o mês escolhido', () => {
  it('classificar devolve o mês escolhido; sem marca, o mês da data', () => {
    expect(classificar(movido).mes).toBe('2026-11')
    expect(classificar(pix()).mes).toBe('2026-12')
  })
  it('o gasto sai de dezembro e entra em novembro (Mês, categorias)', () => {
    const grupo = classificar(movido).grupo
    expect(resumoDoMes([movido], '2026-12').gastou).toBe(0)
    expect(resumoDoMes([movido], '2026-11').gastou).toBe(1500)
    expect(gastosDaCategoria([movido], '2026-11', grupo).total).toBe(1500)
    expect(gastosDaCategoria([movido], '2026-12', grupo).total).toBe(0)
  })
})

describe('mês do gasto: extrato, saldo e Caixa seguem a data real', () => {
  it('o extrato de dezembro continua mostrando o Pix, com o mês escolhido na linha', () => {
    const dez = montarExtrato([movido], '2026-12', 500)
    const linha = dez.dias.flatMap((d) => d.linhas)[0]
    expect(linha.fluxo).toBe(-1500)
    expect(linha.mesGasto).toBe('2026-11')
    expect(linha.moverMes).toBe(true)
    expect(dez.saiu).toBe(1500)
    expect(montarExtrato([movido], '2026-11', 500).dias).toEqual([])
  })
  it('o saldo do fim do dia não muda com a marca', () => {
    const com = montarExtrato([movido], '2026-12', 500).dias[0].saldoFinal
    const sem = montarExtrato([pix()], '2026-12', 500).dias[0].saldoFinal
    expect(com).toBe(sem)
  })
  it('o Caixa conta o Pix em dezembro, o mês em que o dinheiro saiu', () => {
    expect(resumoCaixa([movido], '2026-12', '2026-12-06', CFG, null).saiu).toBe(1500)
    expect(resumoCaixa([movido], '2026-11', '2026-12-06', CFG, null).saiu).toBe(0)
  })
})

describe('podeMoverMes', () => {
  const pode = (t: TransacaoBruta) => podeMoverMes(t, classificar(t))
  it('vale para saída da conta corrente que veio do banco', () => {
    expect(pode(pix())).toBe(true)
  })
  it('não vale para entrada, cartão, manual, escondido, oculto, dividido ou dinheiro da casa', () => {
    expect(pode(pix({ valor: 100, tipo: 'CREDIT', categoria: 'Salary' }))).toBe(false)
    expect(pode(pix({ contaTipo: 'CREDIT', valor: 50 }))).toBe(false)
    expect(pode(pix({ manual: true }))).toBe(false)
    expect(pode(pix({ reservada: true }))).toBe(false)
    expect(pode(pix({ ocultaAte: '2026-12-25' }))).toBe(false)
    expect(pode(pix({ interna: 'marca' }))).toBe(false)
    expect(pode(pix({ divisao: [{ grupo: 'A', sub: null, natureza: 'gasto', valor: 1 }, { grupo: 'B', sub: null, natureza: 'gasto', valor: 2 }] }))).toBe(false)
  })
  it('não vale para pagamento de fatura nem dinheiro entre contas suas', () => {
    expect(pode(pix({ descricao: 'Pagamento de fatura', categoria: 'Credit card payment' }))).toBe(false)
    expect(pode(pix({ categoria: 'Same person transfer' }))).toBe(false)
  })
})

describe('opções de mês', () => {
  it('seis meses antes e dois depois, sem o mês real', () => {
    expect(opcoesDeMesDoGasto('2026-12')).toEqual(['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2027-01', '2027-02'])
  })
  it('valida pelo mês real da data, no fuso de São Paulo', () => {
    expect(mesDoGastoValido('2026-12-06T15:00:00Z', '2026-11')).toBe(true)
    expect(mesDoGastoValido('2026-12-06T15:00:00Z', '2026-12')).toBe(false)
    expect(mesDoGastoValido('2026-12-06T15:00:00Z', '2025-11')).toBe(false)
    expect(mesDoGastoValido('2026-12-06T15:00:00Z', '2026-13')).toBe(false)
    expect(mesDoGastoValido('2026-12-06T15:00:00Z', 202611)).toBe(false)
    // 01/12 às 01:00 UTC ainda é 30/11 em São Paulo: o mês real é novembro.
    expect(mesDoGastoValido('2026-12-01T01:00:00Z', '2026-10')).toBe(true)
    expect(mesDoGastoValido('2026-12-01T01:00:00Z', '2026-11')).toBe(false)
  })
})
