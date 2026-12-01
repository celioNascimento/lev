import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TrioDeValores } from './TrioDeValores'

describe('TrioDeValores', () => {
  const trio = [
    { rotulo: 'Limite', valor: 'R$ 1.000,00' },
    { rotulo: 'Limite usado', valor: 'R$ 400,00' },
    { rotulo: 'Disponível', valor: 'R$ 600,00', tom: 'bom' as const },
  ]

  it('põe o valor do meio em destaque e as pontas menores', () => {
    render(<TrioDeValores valores={trio} rotulo="Limite" />)
    expect(screen.getByText('R$ 400,00').className).toContain('text-xl')
    expect(screen.getByText('R$ 1.000,00').className).toContain('text-sm')
    expect(screen.getByText('R$ 600,00').className).toContain('text-sm')
  })

  it('aplica o tom e alinha as pontas', () => {
    render(<TrioDeValores valores={trio} />)
    expect(screen.getByText('R$ 600,00').className).toContain('text-lev-verde')
    expect(screen.getByText('Disponível').parentElement?.className).toContain('text-right')
    expect(screen.getByText('Limite').parentElement?.className).toContain('text-left')
  })

  it('reduz o do meio quando o valor é muito grande', () => {
    render(<TrioDeValores valores={[trio[0], { rotulo: 'Meio', valor: 'R$ 123.456.789,00' }, trio[2]]} />)
    expect(screen.getByText('R$ 123.456.789,00').className).toContain('text-lg')
  })

  it('com dois valores não dá destaque', () => {
    render(<TrioDeValores valores={[trio[0], trio[1]]} />)
    expect(screen.getByText('R$ 400,00').className).toContain('text-base')
  })
})
