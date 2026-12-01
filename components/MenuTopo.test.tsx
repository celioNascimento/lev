import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MenuTopo } from './MenuTopo'

const abrir = () => fireEvent.click(screen.getByRole('button', { name: 'Menu' }))

describe('MenuTopo', () => {
  it('fechado por padrão: só o botão ☰', () => {
    render(<MenuTopo />)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded')).toBe('false')
  })

  it('ao tocar, abre a folha com as seções e os caminhos', () => {
    render(<MenuTopo />)
    abrir()
    const menu = within(screen.getByRole('dialog', { name: 'Menu' }))
    expect(menu.getByRole('link', { name: 'Início' }).getAttribute('href')).toBe('/')
    expect(menu.getByRole('link', { name: 'Lançar gasto ou entrada à mão' }).getAttribute('href')).toBe('/contas/lancamento')
    expect(menu.getByRole('heading', { name: 'Ajustes' })).toBeTruthy()
    expect(menu.getByRole('heading', { name: 'Dados' })).toBeTruthy()
    expect(menu.getByRole('link', { name: 'Categorias' }).getAttribute('href')).toBe('/contas/categorias')
    expect(menu.getByRole('link', { name: 'Nomes dos bancos' }).getAttribute('href')).toBe('/contas/configuracoes/nomes-dos-bancos')
    expect(menu.getByRole('link', { name: 'Conferir fatura com o app' }).getAttribute('href')).toBe('/contas/configuracoes/conferir-fatura')
    expect(menu.getByRole('link', { name: 'Adicionar outro banco' }).getAttribute('href')).toBe('/contas/configuracoes/adicionar-banco')
    expect(screen.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded')).toBe('true')
  })

  it('Importar extratos leva para a tela de importação', () => {
    render(<MenuTopo />)
    abrir()
    expect(screen.getByRole('link', { name: /Importar extratos/ }).getAttribute('href')).toBe('/contas/importar')
    expect(screen.queryByText('em breve')).toBeNull()
  })

  it('fecha com Fechar, com Esc, tocando no fundo e ao escolher uma linha; tocar dentro da folha não fecha', () => {
    render(<MenuTopo />)
    abrir()
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('dialog')).toBeNull()

    abrir()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()

    abrir()
    fireEvent.click(screen.getByRole('dialog'))
    expect(screen.getByRole('dialog')).toBeTruthy()
    fireEvent.click(screen.getByRole('dialog').parentElement!)
    expect(screen.queryByRole('dialog')).toBeNull()

    abrir()
    fireEvent.click(screen.getByRole('link', { name: 'Categorias' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
