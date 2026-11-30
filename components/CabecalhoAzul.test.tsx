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
