import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TelaPrimeiraSenha } from './TelaPrimeiraSenha'

const replace = vi.fn()
const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, refresh }) }))
vi.mock('@/app/seguranca/primeira-senha/acoes', () => ({ escolherPrimeiraSenhaAcao: vi.fn() }))

beforeEach(() => { replace.mockClear(); refresh.mockClear() })
afterEach(cleanup)

function preencher(nova: string, conf: string) {
  fireEvent.change(screen.getByLabelText('Escolha a sua senha'), { target: { value: nova } })
  fireEvent.change(screen.getByLabelText('Repita a senha'), { target: { value: conf } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar a minha senha' }))
}

describe('TelaPrimeiraSenha', () => {
  it('grava a senha e segue', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<TelaPrimeiraSenha acao={acao} />)
    preencher('senha-bem-longa', 'senha-bem-longa')
    await waitFor(() => expect(acao).toHaveBeenCalledWith({ nova: 'senha-bem-longa', confirmacao: 'senha-bem-longa' }))
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'))
  })
  it('barra senha curta ou diferente sem chamar o servidor', () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<TelaPrimeiraSenha acao={acao} />)
    preencher('curta', 'curta')
    expect(screen.getByRole('alert').textContent).toContain('pelo menos')
    expect(acao).not.toHaveBeenCalled()
  })
  it('mostra a recusa do servidor', async () => {
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'A nova senha precisa ser diferente da senha provisória.' }))
    render(<TelaPrimeiraSenha acao={acao} />)
    preencher('senha-bem-longa', 'senha-bem-longa')
    expect((await screen.findByRole('alert')).textContent).toContain('diferente')
    expect(replace).not.toHaveBeenCalled()
  })
})
