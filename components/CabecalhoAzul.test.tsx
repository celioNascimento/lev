import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CabecalhoAzul } from './CabecalhoAzul'

describe('CabecalhoAzul: troca de mês', () => {
  it('em outro mês, o atalho "Hoje" volta ao mês atual e mantém o resto da consulta', () => {
    render(<CabecalhoAzul rotulo="Cartão" mes={{ atual: '2026-10', hoje: '2026-11', rota: '/contas/cartao', consulta: 'grupo=Mercado' }} />)
    expect(screen.getByRole('link', { name: 'Hoje' }).getAttribute('href')).toBe('/contas/cartao?mes=2026-11&grupo=Mercado')
  })

  it('também aparece num mês futuro', () => {
    render(<CabecalhoAzul rotulo="Mês" mes={{ atual: '2027-02', hoje: '2026-11', rota: '/contas' }} />)
    expect(screen.getByRole('link', { name: 'Hoje' }).getAttribute('href')).toBe('/contas?mes=2026-11')
  })

  it('no mês atual não há atalho "Hoje", e as setas continuam', () => {
    render(<CabecalhoAzul rotulo="Mês" mes={{ atual: '2026-11', hoje: '2026-11', rota: '/contas' }} />)
    expect(screen.queryByRole('link', { name: 'Hoje' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Mês anterior' }).getAttribute('href')).toBe('/contas?mes=2026-10')
  })
})

describe('CabecalhoAzul: primeira linha', () => {
  it('sem "voltar": o logo fica à esquerda, o menu ☰ à direita, e não há engrenagem nem "‹ Início"', () => {
    render(<CabecalhoAzul rotulo="Mês" />)
    expect(screen.getByRole('link', { name: 'Lev, início' }).getAttribute('href')).toBe('/')
    expect(screen.getByRole('button', { name: 'Menu' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Configurações' })).toBeNull()
    expect(screen.queryByText(/Início/, { selector: 'a' })).toBeNull()
  })

  it('com "voltar": o link de volta fica à esquerda e o logo passa para perto do menu', () => {
    render(<CabecalhoAzul rotulo="Extrato" voltar={{ href: '/contas?mes=2026-11', rotulo: 'Mês' }} />)
    expect(screen.getByRole('link', { name: /Mês/ }).getAttribute('href')).toBe('/contas?mes=2026-11')
    expect(screen.getAllByRole('link', { name: 'Lev, início' })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Menu' })).toBeTruthy()
  })
})

describe('CabecalhoAzul: compacto', () => {
  it('sem o título grande (só para leitor de tela) e com o conteúdo extra dentro do topo', () => {
    render(
      <CabecalhoAzul rotulo="Detalhes do cartão" compacto mes={{ atual: '2026-12', hoje: '2026-12', rota: '/contas/cartao' }}>
        <a href="#x">Atalho</a>
      </CabecalhoAzul>,
    )
    const titulo = screen.getByRole('heading', { name: 'Detalhes do cartão' })
    expect(titulo.className).toContain('sr-only')
    expect(screen.getByRole('banner').contains(screen.getByRole('link', { name: 'Atalho' }))).toBe(true)
  })
  it('sem compacto, o título continua grande', () => {
    render(<CabecalhoAzul rotulo="Categorias" />)
    expect(screen.getByRole('heading', { name: 'Categorias' }).className).not.toContain('sr-only')
  })
})
