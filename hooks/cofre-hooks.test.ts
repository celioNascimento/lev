import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAutoBloqueio } from './useAutoBloqueio'
import { LIMPAR_COPIA_MS, useCopiar } from './useCopiar'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('useAutoBloqueio', () => {
  it('trava depois de 5 minutos sem uso', () => {
    const bloquear = vi.fn()
    renderHook(() => useAutoBloqueio(true, bloquear))
    act(() => void vi.advanceTimersByTime(5 * 60_000 - 1))
    expect(bloquear).not.toHaveBeenCalled()
    act(() => void vi.advanceTimersByTime(2))
    expect(bloquear).toHaveBeenCalledTimes(1)
  })

  it('toque, tecla ou rolagem recomeçam a contagem', () => {
    const bloquear = vi.fn()
    renderHook(() => useAutoBloqueio(true, bloquear))
    act(() => void vi.advanceTimersByTime(4 * 60_000))
    act(() => void window.dispatchEvent(new Event('pointerdown')))
    act(() => void vi.advanceTimersByTime(4 * 60_000))
    expect(bloquear).not.toHaveBeenCalled()
    act(() => void vi.advanceTimersByTime(60_001))
    expect(bloquear).toHaveBeenCalledTimes(1)
  })

  it('não conta enquanto o cofre está inativo', () => {
    const bloquear = vi.fn()
    renderHook(() => useAutoBloqueio(false, bloquear))
    act(() => void vi.advanceTimersByTime(60 * 60_000))
    expect(bloquear).not.toHaveBeenCalled()
  })

  it('app que volta do segundo plano depois de mais de 5 minutos trava na hora', () => {
    const bloquear = vi.fn()
    renderHook(() => useAutoBloqueio(true, bloquear))
    const visibilidade = (v: 'hidden' | 'visible') => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v })
      document.dispatchEvent(new Event('visibilitychange'))
    }
    act(() => visibilidade('hidden'))
    // Com o app escondido o relógio do navegador pode parar: a conferência usa a hora de saída e de volta.
    vi.setSystemTime(Date.now() + 6 * 60_000)
    act(() => visibilidade('visible'))
    expect(bloquear).toHaveBeenCalled()
  })

  it('para de escutar ao desmontar', () => {
    const bloquear = vi.fn()
    const { unmount } = renderHook(() => useAutoBloqueio(true, bloquear))
    unmount()
    act(() => void vi.advanceTimersByTime(10 * 60_000))
    expect(bloquear).not.toHaveBeenCalled()
  })
})

describe('useCopiar', () => {
  function clipboard(falha = false) {
    const escrito: string[] = []
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn(async (t: string) => { if (falha) throw new Error('negado'); escrito.push(t) }) } })
    return escrito
  }

  it('copia e limpa a área de transferência depois de 30 segundos', async () => {
    const escrito = clipboard()
    const { result } = renderHook(() => useCopiar())
    await act(async () => { await result.current.copiar('segredo-falso', 'senha') })
    expect(escrito).toEqual(['segredo-falso'])
    expect(result.current.copiado).toBe('senha')
    await act(async () => void vi.advanceTimersByTime(LIMPAR_COPIA_MS - 1))
    expect(escrito).toEqual(['segredo-falso'])
    await act(async () => void vi.advanceTimersByTime(2))
    expect(escrito).toEqual(['segredo-falso', ''])
  })

  it('sair da tela limpa na hora o que ainda estava pendente', async () => {
    const escrito = clipboard()
    const { result, unmount } = renderHook(() => useCopiar())
    await act(async () => { await result.current.copiar('segredo-falso', 'senha') })
    unmount()
    expect(escrito).toEqual(['segredo-falso', ''])
  })

  it('falha ao copiar mostra um aviso e não agenda a limpeza', async () => {
    const escrito = clipboard(true)
    const { result } = renderHook(() => useCopiar())
    await act(async () => { await result.current.copiar('x', 'senha') })
    expect(result.current.erro).toMatch(/Não consegui copiar/)
    expect(result.current.copiado).toBeNull()
    expect(escrito).toEqual([])
  })
})
