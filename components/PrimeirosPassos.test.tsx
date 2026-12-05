import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PrimeirosPassos } from './PrimeirosPassos'

describe('PrimeirosPassos', () => {
  it('avisa que é versão de teste e leva a importar ou lançar à mão', () => {
    render(<PrimeirosPassos />)
    expect(screen.getByText('Versão de teste (MVP)')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Importar um extrato/ }).getAttribute('href')).toBe('/contas/importar')
    expect(screen.getByRole('link', { name: /Lançar à mão/ }).getAttribute('href')).toBe('/contas/lancamento')
  })

  it('não promete conexão automática com o banco', () => {
    render(<PrimeirosPassos />)
    expect(screen.getByText(/não se conecta sozinho ao banco/)).toBeTruthy()
  })
})
