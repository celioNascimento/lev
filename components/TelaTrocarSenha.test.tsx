import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const trocarSenha = vi.fn()
vi.mock('@/services/autenticacao', () => ({ trocarSenha: (...a: unknown[]) => trocarSenha(...a) }))

import { TelaTrocarSenha } from './TelaTrocarSenha'

describe('TelaTrocarSenha', () => {
  beforeEach(() => trocarSenha.mockReset())

  it('avisa quando as senhas não batem, sem chamar o servidor', async () => {
    const u = userEvent.setup()
    render(<TelaTrocarSenha />)
    await u.type(screen.getByLabelText('Nova senha'), 'uma-senha-longa')
    await u.type(screen.getByLabelText('Repita a nova senha'), 'outra-senha-longa')
    await u.click(screen.getByRole('button', { name: 'Trocar senha' }))
    expect(screen.getByRole('alert').textContent).toMatch(/não são iguais/)
    expect(trocarSenha).not.toHaveBeenCalled()
  })

  it('troca a senha e mostra a confirmação com o caminho de volta', async () => {
    trocarSenha.mockResolvedValue({ erro: null })
    const u = userEvent.setup()
    render(<TelaTrocarSenha />)
    await u.type(screen.getByLabelText('Nova senha'), 'uma-senha-longa')
    await u.type(screen.getByLabelText('Repita a nova senha'), 'uma-senha-longa')
    await u.click(screen.getByRole('button', { name: 'Trocar senha' }))
    expect(await screen.findByText('Senha trocada!')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar ao início' }).getAttribute('href')).toBe('/')
  })
})
