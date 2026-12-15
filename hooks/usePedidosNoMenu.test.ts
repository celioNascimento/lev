import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { usePedidosNoMenu } from './usePedidosNoMenu'

describe('usePedidosNoMenu', () => {
  it('não confere nada enquanto o menu está fechado', () => {
    const contar = vi.fn(async () => 2)
    const { result } = renderHook(() => usePedidosNoMenu(false, contar))
    expect(contar).not.toHaveBeenCalled()
    expect(result.current).toBe(0)
  })

  it('com o menu aberto, devolve quantos pedidos esperam', async () => {
    const { result } = renderHook(() => usePedidosNoMenu(true, async () => 2))
    await waitFor(() => expect(result.current).toBe(2))
  })

  it('sem resposta ou com erro, devolve zero', async () => {
    const nulo = renderHook(() => usePedidosNoMenu(true, async () => null))
    await waitFor(() => expect(nulo.result.current).toBe(0))
    const erro = vi.fn(async (): Promise<number | null> => { throw new Error('rede') })
    const falha = renderHook(() => usePedidosNoMenu(true, erro))
    await waitFor(() => expect(erro).toHaveBeenCalled())
    expect(falha.result.current).toBe(0)
  })
})
