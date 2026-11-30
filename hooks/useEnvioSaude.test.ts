import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MENSAGEM_FALHA_ENVIO, MENSAGEM_SEM_RESPOSTA } from '@/lib/com-limite'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))

import { useAcaoRapida } from './useAcaoRapida'
import { useEnvioSaude } from './useEnvioSaude'

beforeEach(() => refresh.mockReset())
afterEach(() => vi.useRealTimers())

describe('useEnvioSaude', () => {
  it('sucesso: marca como salvo e recarrega os dados', async () => {
    const { result } = renderHook(() => useEnvioSaude(async () => ({ ok: true as const })))
    let ok = false
    await act(async () => { ok = await result.current.enviar({}) })
    expect(ok).toBe(true)
    expect(result.current.salvou).toBe(true)
    expect(result.current.enviando).toBe(false)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('erro devolvido pelo servidor aparece e não recarrega', async () => {
    const { result } = renderHook(() => useEnvioSaude(async () => ({ ok: false as const, erro: 'Nome repetido.' })))
    await act(async () => { await result.current.enviar({}) })
    expect(result.current.erro).toBe('Nome repetido.')
    expect(result.current.enviando).toBe(false)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('conexão que cai (a ação falha) mostra aviso e libera o botão', async () => {
    const { result } = renderHook(() => useEnvioSaude(async () => { throw new Error('Failed to fetch') }))
    let ok = true
    await act(async () => { ok = await result.current.enviar({}) })
    expect(ok).toBe(false)
    expect(result.current.erro).toBe(MENSAGEM_FALHA_ENVIO)
    expect(result.current.enviando).toBe(false)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('servidor que nunca responde: depois do limite, avisa e libera o botão', async () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useEnvioSaude(() => new Promise<never>(() => {})))
    let pendente: Promise<boolean> = Promise.resolve(true)
    act(() => { pendente = result.current.enviar({}) })
    expect(result.current.enviando).toBe(true)
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000); await pendente })
    expect(result.current.erro).toBe(MENSAGEM_SEM_RESPOSTA)
    expect(result.current.enviando).toBe(false)
  })
})

describe('useAcaoRapida', () => {
  it('sucesso recarrega; erro do servidor aparece', async () => {
    const { result } = renderHook(() => useAcaoRapida())
    await act(async () => { await result.current.executar(async () => ({ ok: true as const })) })
    expect(refresh).toHaveBeenCalledTimes(1)
    await act(async () => { await result.current.executar(async () => ({ ok: false as const, erro: 'Não achei.' })) })
    expect(result.current.erro).toBe('Não achei.')
    expect(result.current.enviando).toBe(false)
  })

  it('conexão que cai mostra aviso e libera o botão', async () => {
    const { result } = renderHook(() => useAcaoRapida())
    await act(async () => { await result.current.executar(async () => { throw new Error('Failed to fetch') }) })
    expect(result.current.erro).toBe(MENSAGEM_FALHA_ENVIO)
    expect(result.current.enviando).toBe(false)
  })

  it('servidor que nunca responde: depois do limite, avisa e libera o botão', async () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useAcaoRapida())
    let pendente: Promise<void> = Promise.resolve()
    act(() => { pendente = result.current.executar(() => new Promise<never>(() => {})) })
    expect(result.current.enviando).toBe(true)
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000); await pendente })
    expect(result.current.erro).toBe(MENSAGEM_SEM_RESPOSTA)
    expect(result.current.enviando).toBe(false)
  })
})
