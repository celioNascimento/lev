import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

import { useLinkNativo } from './useLinkNativo'

// Uma ponte falsa: guarda quem está ouvindo e deixa o teste "abrir" links.
function ponteFalsa() {
  const parar = vi.fn()
  let abrir: (link: string) => void = () => {}
  const ouvir = vi.fn(async (aoAbrir: (link: string) => void) => {
    abrir = aoAbrir
    return parar
  })
  return { ouvir, parar, abrir: (link: string) => abrir(link) }
}

beforeEach(() => push.mockReset())

describe('useLinkNativo', () => {
  it('abre o caminho de um link levia://app/...', async () => {
    const p = ponteFalsa()
    renderHook(() => useLinkNativo(p.ouvir))
    await waitFor(() => expect(p.ouvir).toHaveBeenCalled())
    p.abrir('levia://app/contas/pagar')
    expect(push).toHaveBeenCalledWith('/contas/pagar')
  })

  it('ignora links fora do formato, sem navegar', async () => {
    const p = ponteFalsa()
    renderHook(() => useLinkNativo(p.ouvir))
    await waitFor(() => expect(p.ouvir).toHaveBeenCalled())
    for (const l of ['https://evil.com', 'levia://app//evil.com', 'levia://app/api/widget', 'levia://outro/contas']) p.abrir(l)
    expect(push).not.toHaveBeenCalled()
  })

  it('solta o ouvinte quando sai da tela', async () => {
    const p = ponteFalsa()
    const { unmount } = renderHook(() => useLinkNativo(p.ouvir))
    await waitFor(() => expect(p.ouvir).toHaveBeenCalled())
    await Promise.resolve()
    unmount()
    expect(p.parar).toHaveBeenCalledTimes(1)
  })

  it('se a ponte falhar, não quebra a tela', async () => {
    const ouvir = vi.fn().mockRejectedValue(new Error('sem ponte'))
    renderHook(() => useLinkNativo(ouvir))
    await waitFor(() => expect(ouvir).toHaveBeenCalled())
    expect(push).not.toHaveBeenCalled()
  })

  it('sai da tela antes de a ponte responder: solta o ouvinte assim que ela responde', async () => {
    const parar = vi.fn()
    let responder: (p: () => void) => void = () => {}
    const ouvir = vi.fn(() => new Promise<() => void>((r) => (responder = r)))
    const { unmount } = renderHook(() => useLinkNativo(ouvir))
    unmount()
    responder(parar)
    await waitFor(() => expect(parar).toHaveBeenCalledTimes(1))
  })
})
