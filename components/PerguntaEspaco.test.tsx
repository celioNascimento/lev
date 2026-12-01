import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { criando } from '@/lib/espaco/com-espaco'
import { gravarEspacoNoNavegador, lerEspacoDoNavegador } from '@/lib/espaco/navegador'
import { PerguntaEspaco } from './PerguntaEspaco'

beforeEach(() => {
  document.cookie = 'lev_espaco=; path=/; max-age=0'
})

describe('PerguntaEspaco ("Em qual espaço?")', () => {
  it('fica escondida até uma ação de criar rodar em "Tudo"', () => {
    render(<PerguntaEspaco />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('em "Tudo" abre; a escolha segue com a ação e depois volta para "Tudo"', async () => {
    render(<PerguntaEspaco />)
    gravarEspacoNoNavegador('tudo')
    let durante = ''
    const acao = vi.fn(async () => {
      durante = lerEspacoDoNavegador()
      return { ok: true as const }
    })
    let resultado: Promise<unknown> = Promise.resolve()
    await act(async () => {
      resultado = criando(acao)()
    })
    expect(screen.getByRole('dialog', { name: 'Em qual espaço?' })).toBeTruthy()
    expect(acao).not.toHaveBeenCalled()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Família/ }))
      await resultado
    })
    expect(durante).toBe('familia')
    expect(lerEspacoDoNavegador()).toBe('tudo')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Fechar cancela: a ação não roda e avisa', async () => {
    render(<PerguntaEspaco />)
    gravarEspacoNoNavegador('tudo')
    const acao = vi.fn()
    let resultado: Promise<unknown> = Promise.resolve()
    await act(async () => {
      resultado = criando(acao)()
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    })
    expect(await resultado).toEqual({ ok: false, erro: 'Escolha onde salvar: Meu ou Família.' })
    expect(acao).not.toHaveBeenCalled()
  })
})
