import { describe, expect, it } from 'vitest'
import { diaMesCurto, eixoDoMes, formatarTick, ticksDoEixo } from './eixo-saldo'

describe('ticksDoEixo', () => {
  it('quatro valores igualmente espaçados, do menor ao maior', () => {
    expect(ticksDoEixo(0, 180)).toEqual([0, 60, 120, 180])
  })
  it('sem variação, um valor só', () => {
    expect(ticksDoEixo(100, 100)).toEqual([100])
  })
})

describe('formatarTick', () => {
  it('sem R$ e sem centavos', () => {
    expect(formatarTick(44040.26, 1000)).toBe('44.040')
    expect(formatarTick(181, 181)).toBe('181')
  })
  it('variação pequena mostra centavos', () => {
    expect(formatarTick(100.5, 2)).toBe('100,50')
  })
})

describe('diaMesCurto', () => {
  it('dd/mm', () => expect(diaMesCurto('2026-11-25')).toBe('25/11'))
})

describe('eixoDoMes', () => {
  it('começo, de 7 em 7 dias e o último dia', () => {
    expect(eixoDoMes('2026-11', 30).map((e) => e.texto)).toEqual(['01/11', '07/11', '14/11', '21/11', '30/11'])
    expect(eixoDoMes('2026-12', 31).map((e) => e.x)).toEqual([0, 7, 14, 21, 31])
  })
  it('fevereiro curto não amontoa o último rótulo', () => {
    expect(eixoDoMes('2027-02', 28).map((e) => e.texto)).toEqual(['01/02', '07/02', '14/02', '21/02', '28/02'])
  })
})
