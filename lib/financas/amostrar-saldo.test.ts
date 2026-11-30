import { describe, expect, it } from 'vitest'
import { amostrarReais } from './amostrar-saldo'
import type { PontoSaldo } from './serie-saldo'

// Saldo "de brinquedo": parado em 1000, com os valores que o teste quiser em dias específicos.
const serie = (ultimoDia: number, especiais: Record<number, number> = {}): PontoSaldo[] =>
  Array.from({ length: ultimoDia + 1 }, (_, dia) => ({ dia, saldo: especiais[dia] ?? 1000 }))

const dias = (p: PontoSaldo[]) => p.map((x) => x.dia)

describe('amostrarReais', () => {
  it('mês fechado de 31 dias: começo, de 5 em 5 dias e o último dia', () => {
    expect(dias(amostrarReais(serie(31)))).toEqual([0, 5, 10, 15, 20, 25, 30, 31])
  })

  it('mês de 30 dias: o dia 30 é o último e não repete', () => {
    expect(dias(amostrarReais(serie(30)))).toEqual([0, 5, 10, 15, 20, 25, 30])
  })

  it('fevereiro de 28 dias: termina no dia 28', () => {
    expect(dias(amostrarReais(serie(28)))).toEqual([0, 5, 10, 15, 20, 25, 28])
  })

  it('mês em andamento: só os dias que já passaram, terminando em hoje', () => {
    expect(dias(amostrarReais(serie(12)))).toEqual([0, 5, 10, 12])
    expect(dias(amostrarReais(serie(3)))).toEqual([0, 3])
  })

  it('o dia do maior e o do menor saldo entram sempre, para o pico nunca sumir entre duas amostras', () => {
    const p = amostrarReais(serie(31, { 12: 5000, 17: 20 }))
    expect(dias(p)).toEqual([0, 5, 10, 12, 15, 17, 20, 25, 30, 31])
    expect(p.find((x) => x.dia === 12)?.saldo).toBe(5000)
  })

  it('usa os pontos originais (mesmo saldo), em ordem e sem repetir dia', () => {
    const original = serie(31, { 5: 300, 30: 3100, 31: 458 })
    const p = amostrarReais(original)
    for (const ponto of p) expect(ponto).toBe(original[ponto.dia])
    expect(new Set(dias(p)).size).toBe(p.length)
    expect(dias(p)).toEqual([...dias(p)].sort((a, b) => a - b))
  })

  it('com 2 pontos ou menos, devolve como veio', () => {
    expect(amostrarReais([])).toEqual([])
    expect(dias(amostrarReais(serie(1)))).toEqual([0, 1])
  })
})
