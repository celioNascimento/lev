import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MenuLev } from './MenuLev'

const abrir = () => fireEvent.click(screen.getByRole('button', { name: 'Menu' }))

describe('MenuLev (☰)', () => {
  it('fechado por padrão: só o botão', () => {
    render(<MenuLev />)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded')).toBe('false')
  })

  it('abre com Início, Contas, Projetos e Configurações, o tema e o Sair', () => {
    render(<MenuLev />)
    abrir()
    const menu = within(screen.getByRole('dialog', { name: 'Menu' }))
    expect(menu.getByRole('link', { name: 'Início' }).getAttribute('href')).toBe('/')
    expect(menu.getByRole('link', { name: 'Contas' }).getAttribute('href')).toBe('/contas')
    expect(menu.getByRole('link', { name: 'Projetos' }).getAttribute('href')).toBe('/projetos')
    expect(menu.getByRole('link', { name: 'Configurações' }).getAttribute('href')).toBe('/contas/configuracoes')
    expect(menu.getByRole('radiogroup', { name: 'Tema' })).toBeTruthy()
    expect(menu.getByRole('button', { name: 'Sair' })).toBeTruthy()
  })

  it('fecha com Fechar, com Esc e ao escolher uma linha; tocar dentro da folha não fecha', () => {
    render(<MenuLev />)
    abrir()
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    abrir()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    abrir()
    fireEvent.click(screen.getByRole('dialog'))
    expect(screen.getByRole('dialog')).toBeTruthy()
    fireEvent.click(screen.getByRole('link', { name: 'Contas' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
