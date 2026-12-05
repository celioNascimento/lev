import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AceitarConvite } from './AceitarConvite'

const replace = vi.fn()
const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, refresh }) }))
vi.mock('@/app/convite/acoes', () => ({ aceitarConviteAcao: vi.fn() }))

beforeEach(() => { replace.mockClear(); refresh.mockClear() })
afterEach(cleanup)

function preencher(email = 'ana@exemplo.com', senha = 'senha-bem-longa', confirmacao = 'senha-bem-longa', aceitar = true) {
  fireEvent.change(screen.getByLabelText('Seu e-mail'), { target: { value: email } })
  fireEvent.change(screen.getByLabelText('Escolha a sua senha'), { target: { value: senha } })
  fireEvent.change(screen.getByLabelText('Repita a senha'), { target: { value: confirmacao } })
  if (aceitar) fireEvent.click(screen.getByRole('checkbox', { name: /Li e concordo/ }))
}

describe('AceitarConvite', () => {
  it('começa com o nome do convite e envia o formulário', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<AceitarConvite codigo="ABC" nomeConvidado="Ana" acao={acao} />)
    expect((screen.getByLabelText('Seu nome') as HTMLInputElement).value).toBe('Ana')
    preencher()
    fireEvent.click(screen.getByRole('button', { name: 'Entrar na família' }))
    await waitFor(() => expect(acao).toHaveBeenCalledWith({ codigo: 'ABC', nome: 'Ana', email: 'ana@exemplo.com', senha: 'senha-bem-longa', confirmacao: 'senha-bem-longa', aceite: true }))
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'))
  })
  it('barra senha curta ou diferente sem chamar o servidor', () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<AceitarConvite codigo="ABC" nomeConvidado="Ana" acao={acao} />)
    preencher('ana@exemplo.com', 'curta', 'curta')
    fireEvent.click(screen.getByRole('button', { name: 'Entrar na família' }))
    expect(screen.getByRole('alert').textContent).toContain('pelo menos')
    expect(acao).not.toHaveBeenCalled()
  })
  it('sem marcar que leu e concorda, não chama o servidor', () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<AceitarConvite codigo="ABC" nomeConvidado="Ana" acao={acao} />)
    preencher('ana@exemplo.com', 'senha-bem-longa', 'senha-bem-longa', false)
    fireEvent.click(screen.getByRole('button', { name: 'Entrar na família' }))
    expect(screen.getByRole('alert').textContent).toContain('Termos de Uso')
    expect(acao).not.toHaveBeenCalled()
  })
  it('liga aos Termos e à Política', () => {
    render(<AceitarConvite codigo="ABC" nomeConvidado="Ana" acao={vi.fn()} />)
    expect(screen.getByRole('link', { name: 'Termos de Uso' }).getAttribute('href')).toBe('/termos')
    expect(screen.getByRole('link', { name: 'Política de Privacidade' }).getAttribute('href')).toBe('/privacidade')
  })
  it('mostra a recusa do servidor e não sai da tela', async () => {
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'Este convite não vale mais.' }))
    render(<AceitarConvite codigo="ABC" nomeConvidado="Ana" acao={acao} />)
    preencher()
    fireEvent.click(screen.getByRole('button', { name: 'Entrar na família' }))
    expect((await screen.findByRole('alert')).textContent).toContain('não vale mais')
    expect(replace).not.toHaveBeenCalled()
  })
})
