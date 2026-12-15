import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AvisoDePedidosDoMuse } from './AvisoDePedidosDoMuse'

describe('AvisoDePedidosDoMuse', () => {
  it('sem pedido esperando, não aparece', () => {
    const { container } = render(<AvisoDePedidosDoMuse quantidade={0} />)
    expect(container.innerHTML).toBe('')
  })

  it('com um pedido, avisa no singular e leva à tela de aceite', () => {
    render(<AvisoDePedidosDoMuse quantidade={1} />)
    const link = screen.getByRole('link', { name: /1 pedido do Muse aguardando/ })
    expect(link.getAttribute('href')).toBe('/pedidos-do-muse')
    expect(screen.getByText('Ver pedidos')).toBeTruthy()
  })

  it('com vários, avisa no plural', () => {
    render(<AvisoDePedidosDoMuse quantidade={3} />)
    expect(screen.getByText('3 pedidos do Muse aguardando')).toBeTruthy()
  })
})
