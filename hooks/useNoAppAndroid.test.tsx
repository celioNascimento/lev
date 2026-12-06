import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useNoAppAndroid } from './useNoAppAndroid'

describe('useNoAppAndroid', () => {
  it('começa falso e vira verdadeiro quando a ponte diz que está no app', async () => {
    const detectar = () => Promise.resolve(true)
    const { result } = renderHook(() => useNoAppAndroid(detectar))
    expect(result.current).toBe(false)
    await waitFor(() => expect(result.current).toBe(true))
  })
  it('continua falso no navegador comum', async () => {
    const detectar = () => Promise.resolve(false)
    const { result } = renderHook(() => useNoAppAndroid(detectar))
    await Promise.resolve()
    expect(result.current).toBe(false)
  })
  it('continua falso se a ponte falhar', async () => {
    const detectar = () => Promise.reject(new Error('sem ponte'))
    const { result } = renderHook(() => useNoAppAndroid(detectar))
    await Promise.resolve()
    expect(result.current).toBe(false)
  })
})
