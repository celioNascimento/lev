import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CartaoDaAtencaoDoMes } from './CartaoDaAtencaoDoMes'

describe('CartaoDaAtencaoDoMes', () => {
  it('leva às Análises e mostra a linha do Levia', () => {
    render(<CartaoDaAtencaoDoMes card={{ levia: { titulo: '3 pontos pedem atenção', detalhe: 'Serviços passou do teto', urgente: true }, muse: null }} />)
    expect(screen.getByRole('link').getAttribute('href')).toBe('/analises')
    expect(screen.getByText('3 pontos pedem atenção')).toBeTruthy()
    expect(screen.getByText('Serviços passou do teto')).toBeTruthy()
    expect(screen.queryByText('via Muse')).toBeNull()
  })
  it('com leitura, mostra a segunda linha com o selo e o aviso de que o Levia não conferiu', () => {
    render(<CartaoDaAtencaoDoMes card={{ levia: { titulo: 'Nada pedindo atenção agora', detalhe: null, urgente: false }, muse: { titulo: 'Janeiro fecha negativo', detalhe: '2 pontos · enviada hoje às 14h05', urgente: true } }} />)
    expect(screen.getByText('via Muse')).toBeTruthy()
    expect(screen.getByText('Janeiro fecha negativo', { exact: false })).toBeTruthy()
    expect(screen.getByText(/O Levia não conferiu/)).toBeTruthy()
  })
})
