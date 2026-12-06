import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MS_DO_AVISO } from '@/hooks/useChipEspaco'
import { lerEspacoDoNavegador } from '@/lib/espaco/navegador'
import { SeletorEspaco } from './SeletorEspaco'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))

beforeEach(() => {
  refresh.mockClear()
  document.cookie = 'lev_espaco=; path=/; max-age=0'
})

afterEach(() => {
  vi.useRealTimers()
})

const chip = (nome: string) => screen.getByRole('button', { name: `Espaço: ${nome}. Trocar` })

describe('SeletorEspaco (chip)', () => {
  it('mostra só o chip do espaço atual; a lista começa fechada', () => {
    render(<SeletorEspaco inicial="familia" />)
    expect(chip('Família').getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('radiogroup')).toBeNull()
    expect(screen.queryByText('Família')).toBeNull() // o nome não aparece escrito, só no rótulo de acessibilidade
  })

  it('ao tocar no chip, abre Tudo, Meu e Família, com o espaço atual marcado', () => {
    render(<SeletorEspaco inicial="familia" />)
    fireEvent.click(chip('Família'))
    expect(chip('Família').getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('radiogroup', { name: 'Espaço' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Família' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: 'Meu' }).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('radio', { name: 'Tudo' }).getAttribute('aria-checked')).toBe('false')
  })

  it('ao escolher, grava o cookie, fecha a lista, troca o chip e pede para refazer a tela', () => {
    render(<SeletorEspaco inicial="familia" />)
    fireEvent.click(chip('Família'))
    fireEvent.click(screen.getByRole('radio', { name: 'Meu' }))
    expect(lerEspacoDoNavegador()).toBe('meu')
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('radiogroup')).toBeNull()
    expect(chip('Meu')).toBeTruthy()
  })

  it('depois de trocar, o nome aparece e some sozinho em 2 segundos', () => {
    vi.useFakeTimers()
    render(<SeletorEspaco inicial="familia" />)
    fireEvent.click(chip('Família'))
    fireEvent.click(screen.getByRole('radio', { name: 'Tudo' }))
    expect(screen.getByRole('status').textContent).toBe('Tudo')
    act(() => {
      vi.advanceTimersByTime(MS_DO_AVISO)
    })
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('tocar no espaço que já está marcado só fecha a lista: sem cookie novo, sem refazer a tela, sem aviso', () => {
    render(<SeletorEspaco inicial="familia" />)
    fireEvent.click(chip('Família'))
    fireEvent.click(screen.getByRole('radio', { name: 'Família' }))
    expect(refresh).not.toHaveBeenCalled()
    expect(screen.queryByRole('radiogroup')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('tocar no chip de novo, apertar Esc ou tocar fora fecha a lista', () => {
    render(<SeletorEspaco inicial="familia" />)
    fireEvent.click(chip('Família'))
    fireEvent.click(chip('Família'))
    expect(screen.queryByRole('radiogroup')).toBeNull()

    fireEvent.click(chip('Família'))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('radiogroup')).toBeNull()

    fireEvent.click(chip('Família'))
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('radiogroup')).toBeNull()
  })

  it('tocar dentro da lista não a fecha por engano (só a escolha fecha)', () => {
    render(<SeletorEspaco inicial="familia" />)
    fireEvent.click(chip('Família'))
    fireEvent.pointerDown(screen.getByRole('radiogroup'))
    expect(screen.getByRole('radiogroup')).toBeTruthy()
  })
})
