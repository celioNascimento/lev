import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { lerEspacoDoNavegador } from '@/lib/espaco/navegador'
import { SeletorEspaco } from './SeletorEspaco'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))

beforeEach(() => {
  refresh.mockClear()
  document.cookie = 'lev_espaco=; path=/; max-age=0'
})

describe('SeletorEspaco', () => {
  it('mostra Tudo, Meu e Família, com o espaço atual marcado', () => {
    render(<SeletorEspaco inicial="familia" />)
    expect(screen.getByRole('radiogroup', { name: 'Espaço' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Família' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: 'Meu' }).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('radio', { name: 'Tudo' }).getAttribute('aria-checked')).toBe('false')
  })
  it('a aba marcada leva o azul das abas; as outras não', () => {
    render(<SeletorEspaco inicial="familia" />)
    expect(screen.getByRole('radio', { name: 'Família' }).className).toContain('bg-lev-aba-ativa')
    expect(screen.getByRole('radio', { name: 'Meu' }).className).not.toContain('bg-lev-aba-ativa')
  })
  it('ao escolher, grava o cookie, marca o novo e pede para refazer a tela', () => {
    render(<SeletorEspaco inicial="familia" />)
    fireEvent.click(screen.getByRole('radio', { name: 'Meu' }))
    expect(lerEspacoDoNavegador()).toBe('meu')
    expect(screen.getByRole('radio', { name: 'Meu' }).getAttribute('aria-checked')).toBe('true')
    expect(refresh).toHaveBeenCalledTimes(1)
  })
  it('tocar no espaço que já está marcado não faz nada', () => {
    render(<SeletorEspaco inicial="familia" />)
    fireEvent.click(screen.getByRole('radio', { name: 'Família' }))
    expect(refresh).not.toHaveBeenCalled()
  })
})
