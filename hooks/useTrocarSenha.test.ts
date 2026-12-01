import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const trocarSenha = vi.fn()
vi.mock('@/services/autenticacao', () => ({ trocarSenha: (...a: unknown[]) => trocarSenha(...a) }))

import { useTrocarSenha } from './useTrocarSenha'

describe('useTrocarSenha', () => {
  beforeEach(() => trocarSenha.mockReset())

  it('não chama o servidor com senha curta ou confirmação diferente', async () => {
    const { result } = renderHook(() => useTrocarSenha())
    await act(() => result.current.trocar('curta', 'curta'))
    expect(result.current.erro).toMatch(/pelo menos 10/)
    await act(() => result.current.trocar('uma-senha-longa', 'outra-senha-longa'))
    expect(result.current.erro).toMatch(/não são iguais/)
    expect(trocarSenha).not.toHaveBeenCalled()
  })

  it('mostra o erro do servidor e libera o botão', async () => {
    trocarSenha.mockResolvedValue({ erro: 'A nova senha precisa ser diferente da atual.' })
    const { result } = renderHook(() => useTrocarSenha())
    await act(() => result.current.trocar('uma-senha-longa', 'uma-senha-longa'))
    expect(result.current.erro).toMatch(/diferente da atual/)
    expect(result.current.enviando).toBe(false)
    expect(result.current.trocou).toBe(false)
  })

  it('em caso de sucesso, marca como trocada e limpa o erro', async () => {
    trocarSenha.mockResolvedValue({ erro: null })
    const { result } = renderHook(() => useTrocarSenha())
    await act(() => result.current.trocar('uma-senha-longa', 'uma-senha-longa'))
    expect(trocarSenha).toHaveBeenCalledWith('uma-senha-longa')
    expect(result.current.trocou).toBe(true)
    expect(result.current.erro).toBeNull()
  })
})
