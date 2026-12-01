import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { FormContasQueAparecem } from './FormContasQueAparecem'

const contas = [
  { id: 'a', nome: 'Nubank Célio', rotulo: 'Conta final 1234' },
  { id: 'b', nome: 'Dinheiro', rotulo: 'Conta lançada à mão' },
]

beforeEach(() => localStorage.clear())

describe('FormContasQueAparecem', () => {
  it('começa com todas ligadas', () => {
    render(<FormContasQueAparecem contas={contas} />)
    for (const c of contas) expect(screen.getByRole('switch', { name: c.nome }).getAttribute('aria-checked')).toBe('true')
    expect(screen.queryByRole('button', { name: 'Mostrar todas' })).toBeNull()
  })

  it('desligar guarda a conta como escondida neste aparelho; ligar de novo tira', () => {
    render(<FormContasQueAparecem contas={contas} />)
    fireEvent.click(screen.getByRole('switch', { name: 'Dinheiro' }))
    expect(screen.getByRole('switch', { name: 'Dinheiro' }).getAttribute('aria-checked')).toBe('false')
    expect(JSON.parse(localStorage.getItem('lev-contas-ocultas') ?? '[]')).toEqual(['b'])
    fireEvent.click(screen.getByRole('switch', { name: 'Dinheiro' }))
    expect(JSON.parse(localStorage.getItem('lev-contas-ocultas') ?? '[]')).toEqual([])
  })

  it('"Mostrar todas" liga tudo de uma vez', () => {
    localStorage.setItem('lev-contas-ocultas', JSON.stringify(['a', 'b']))
    render(<FormContasQueAparecem contas={contas} />)
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar todas' }))
    for (const c of contas) expect(screen.getByRole('switch', { name: c.nome }).getAttribute('aria-checked')).toBe('true')
  })
})
