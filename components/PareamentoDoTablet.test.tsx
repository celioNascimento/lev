import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PareamentoDoTablet } from './PareamentoDoTablet'

const replace = vi.fn()
const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, refresh }) }))
vi.mock('@/app/tablet/acoes', () => ({ parearTabletAcao: vi.fn() }))

beforeEach(() => {
  replace.mockClear()
  refresh.mockClear()
})
afterEach(cleanup)

describe('PareamentoDoTablet', () => {
  it('envia o código e segue para o Quadro', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<PareamentoDoTablet acao={acao} />)
    fireEvent.change(screen.getByLabelText('Código do tablet'), { target: { value: 'abcd-efgh' } })
    fireEvent.click(screen.getByRole('button', { name: 'Parear este tablet' }))
    await waitFor(() => expect(acao).toHaveBeenCalledWith({ codigo: 'abcd-efgh' }))
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/quadro'))
  })
  it('barra código fora do formato sem chamar o servidor', () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<PareamentoDoTablet acao={acao} />)
    fireEvent.change(screen.getByLabelText('Código do tablet'), { target: { value: 'ab12' } })
    fireEvent.click(screen.getByRole('button', { name: 'Parear este tablet' }))
    expect(screen.getByRole('alert').textContent).toContain('8 letras e números')
    expect(acao).not.toHaveBeenCalled()
  })
  it('mostra a recusa do servidor e não sai da tela', async () => {
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'Esse código não vale mais.' }))
    render(<PareamentoDoTablet acao={acao} />)
    fireEvent.change(screen.getByLabelText('Código do tablet'), { target: { value: 'ABCD-EFGH' } })
    fireEvent.click(screen.getByRole('button', { name: 'Parear este tablet' }))
    expect((await screen.findByRole('alert')).textContent).toContain('não vale mais')
    expect(replace).not.toHaveBeenCalled()
  })
})
