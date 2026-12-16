import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useGerirFamiliaNoMenu } from './useGerirFamiliaNoMenu'

describe('useGerirFamiliaNoMenu', () => {
  it('não confere nada enquanto o menu está fechado', () => {
    const conferir = vi.fn(async () => true)
    const { result } = renderHook(() => useGerirFamiliaNoMenu(false, conferir))
    expect(conferir).not.toHaveBeenCalled()
    expect(result.current).toBe(false)
  })
  it('com o menu aberto, devolve verdadeiro só quando a pessoa pode gerir', async () => {
    const sim = renderHook(() => useGerirFamiliaNoMenu(true, async () => true))
    await waitFor(() => expect(sim.result.current).toBe(true))
    const nao = renderHook(() => useGerirFamiliaNoMenu(true, async () => false))
    await waitFor(() => expect(nao.result.current).toBe(false))
  })
  it('sem resposta ou com erro, devolve falso', async () => {
    const nulo = renderHook(() => useGerirFamiliaNoMenu(true, async () => null))
    await waitFor(() => expect(nulo.result.current).toBe(false))
    const erro = vi.fn(async (): Promise<boolean | null> => { throw new Error('rede') })
    const falha = renderHook(() => useGerirFamiliaNoMenu(true, erro))
    await waitFor(() => expect(erro).toHaveBeenCalled())
    expect(falha.result.current).toBe(false)
  })
})
