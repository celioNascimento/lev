import { describe, expect, it } from 'vitest'
import { avisoNovoPedido, avisoRespostaDoPedido } from './avisos'

describe('avisos do Quadro', () => {
  it('novo pedido: avisa os adultos sem dizer o que foi pedido', () => {
    const a = avisoNovoPedido('Léo')
    expect(a.corpo).toBe('Léo fez um pedido de permissão.')
    expect(a.url).toBe('/quadro/pedidos')
    expect(avisoNovoPedido(null).corpo).toContain('Um dos filhos')
  })
  it('resposta: a tela bloqueada não revela a decisão negativa nem o recado', () => {
    expect(avisoRespostaDoPedido('aprovado').corpo).toContain('pode')
    expect(avisoRespostaDoPedido('negado').corpo).toBe('Seu pedido tem resposta.')
    expect(avisoRespostaDoPedido('conversar').corpo).toContain('conversar')
  })
})
