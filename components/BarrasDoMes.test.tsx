import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BarrasDoMes } from './BarrasDoMes'

const larguras = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('[style]')].map((e) => e.style.width)

describe('BarrasDoMes', () => {
  it('este mês e o passado na mesma escala: R$ 15 contra R$ 777 é uma barra curta, não uma cheia', () => {
    const { container } = render(<BarrasDoMes total={15} anterior={777.77} escala={777.77} cor="destaque" />)
    const [este, passado] = larguras(container)
    expect(parseFloat(este)).toBeLessThan(5)
    expect(passado).toBe('100%')
  })

  it('sem mês passado mostra só a barra deste mês', () => {
    const { container } = render(<BarrasDoMes total={50} escala={100} cor="verde" />)
    expect(larguras(container)).toEqual(['50%'])
  })

  it('nunca passa de 100% nem some (mínimo visível)', () => {
    const { container } = render(<BarrasDoMes total={500} anterior={0.01} escala={100} cor="destaque" />)
    expect(larguras(container)[0]).toBe('100%')
    const { container: c2 } = render(<BarrasDoMes total={0.5} escala={1000} cor="destaque" />)
    expect(parseFloat(larguras(c2)[0])).toBeGreaterThanOrEqual(2)
  })
})
