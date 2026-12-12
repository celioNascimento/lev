import { describe, expect, it } from 'vitest'
import { PEDIDOS_POR_MINUTO, excedeuLimite } from './limite'

describe('excedeuLimite', () => {
  it('o 60º pedido do minuto passa e o 61º é barrado', () => {
    expect(PEDIDOS_POR_MINUTO).toBe(60)
    expect(excedeuLimite(1)).toBe(false)
    expect(excedeuLimite(60)).toBe(false)
    expect(excedeuLimite(61)).toBe(true)
  })
  it('número estranho do banco bloqueia (na dúvida, barra)', () => {
    for (const ruim of [NaN, Infinity, -Infinity]) expect(excedeuLimite(ruim)).toBe(true)
  })
})
