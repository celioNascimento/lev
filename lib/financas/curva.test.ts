import { describe, expect, it } from 'vitest'
import { caminhoSuave } from './curva'

const numeros = (d: string) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)

describe('caminhoSuave', () => {
  it('sem pelo menos 2 pontos, não desenha nada', () => {
    expect(caminhoSuave([])).toBe('')
    expect(caminhoSuave([{ x: 0, y: 5 }])).toBe('')
  })

  it('começa no primeiro ponto, termina no último e passa por todos os do meio', () => {
    const pontos = [{ x: 0, y: 10 }, { x: 50, y: 40 }, { x: 120, y: 5 }, { x: 300, y: 30 }]
    const d = caminhoSuave(pontos)
    expect(d.startsWith('M0.0 10.0')).toBe(true)
    expect(d.match(/C/g)).toHaveLength(3)
    for (const p of pontos.slice(1)) expect(d).toContain(`${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    expect(d.endsWith('300.0 30.0')).toBe(true)
  })

  it('dois pontos viram uma reta (os pontos de controle ficam sobre ela)', () => {
    const [, , c1x, c1y, c2x, c2y] = numeros(caminhoSuave([{ x: 0, y: 0 }, { x: 90, y: 30 }]))
    expect([c1x, c1y]).toEqual([30, 10])
    expect([c2x, c2y]).toEqual([60, 20])
  })

  it('nunca passa do máximo nem do mínimo dos pontos (sem barriga para cima do pico nem para baixo do vale)', () => {
    // pico de um dia no meio de um trecho parado: o caso do salário que entra e sai
    const ys = [50, 50, 50, 10, 50, 50, 50, 50]
    const pontos = ys.map((y, i) => ({ x: i * 40, y }))
    const d = caminhoSuave(pontos)
    const todos = numeros(d)
    // y está nas posições ímpares depois do 'M x y' (cada C traz x1 y1 x2 y2 x y)
    const valoresY = todos.filter((_, i) => i % 2 === 1)
    expect(Math.min(...valoresY)).toBeGreaterThanOrEqual(10)
    expect(Math.max(...valoresY)).toBeLessThanOrEqual(50)
  })

  it('trecho parado continua reto (sem ondulação entre pontos de mesmo valor)', () => {
    const pontos = [{ x: 0, y: 30 }, { x: 100, y: 30 }, { x: 200, y: 30 }]
    const valoresY = numeros(caminhoSuave(pontos)).filter((_, i) => i % 2 === 1)
    expect(new Set(valoresY)).toEqual(new Set([30]))
  })

  it('não gera NaN com dois pontos no mesmo x', () => {
    expect(caminhoSuave([{ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 50, y: 5 }])).not.toMatch(/NaN|Infinity/)
  })
})
