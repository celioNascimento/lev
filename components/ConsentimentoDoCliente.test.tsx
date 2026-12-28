import { ConsentimentoDoCliente, NUNCA_SAI } from './ConsentimentoDoCliente'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { AcoesDoConsentimento } from '@/hooks/useConsentimento'

vi.mock('@/app/oauth/consentimento/acoes', () => ({ aprovarConsentimentoAcao: vi.fn(), recusarConsentimentoAcao: vi.fn() }))

const URL_OK = 'https://claude.ai/api/mcp/auth_callback?code=abc'
const acoes = (aprovar: unknown = { ok: true, url: URL_OK }, recusar: unknown = { ok: true, url: `${URL_OK}&error=access_denied` }) =>
  ({ aprovar: vi.fn(async () => aprovar), recusar: vi.fn(async () => recusar), ir: vi.fn() }) as unknown as AcoesDoConsentimento & { aprovar: ReturnType<typeof vi.fn>; recusar: ReturnType<typeof vi.fn>; ir: ReturnType<typeof vi.fn> }

const props = { authorizationId: 'aut-12345678', cliente: 'Claude', host: 'claude.ai', aviso: null, reconectando: false }

describe('ConsentimentoDoCliente', () => {
  it('mostra quem pede, para onde volta, as duas opções e o que nunca sai', () => {
    render(<ConsentimentoDoCliente {...props} acoes={acoes()} />)
    expect(screen.getByText('Claude quer acessar o seu Levia')).toBeTruthy()
    expect(screen.getByText('claude.ai')).toBeTruthy()
    expect((screen.getByRole('radio', { name: /Só leitura/ }) as HTMLInputElement).checked).toBe(true)
    expect((screen.getByRole('radio', { name: /Leitura e escrita/ }) as HTMLInputElement).checked).toBe(false)
    expect(screen.getByText(new RegExp(NUNCA_SAI.slice(0, 30)))).toBeTruthy()
  })
  it('permitir sem mexer manda "leitura" e leva ao endereço de volta', async () => {
    const a = acoes()
    render(<ConsentimentoDoCliente {...props} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Permitir' }))
    await waitFor(() => expect(a.aprovar).toHaveBeenCalledWith('aut-12345678', 'leitura'))
    expect(a.ir).toHaveBeenCalledWith(URL_OK)
  })
  it('escolher escrita manda "leitura_e_escrita"', async () => {
    const a = acoes()
    render(<ConsentimentoDoCliente {...props} acoes={a} />)
    fireEvent.click(screen.getByRole('radio', { name: /Leitura e escrita/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Permitir' }))
    await waitFor(() => expect(a.aprovar).toHaveBeenCalledWith('aut-12345678', 'leitura_e_escrita'))
  })
  it('recusar leva ao endereço de volta com a recusa', async () => {
    const a = acoes()
    render(<ConsentimentoDoCliente {...props} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Recusar' }))
    await waitFor(() => expect(a.recusar).toHaveBeenCalledWith('aut-12345678'))
    expect(a.ir).toHaveBeenCalled()
  })
  it('erro do servidor aparece e não sai da tela', async () => {
    const a = acoes({ ok: false, erro: 'Este pedido de conexão não vale mais.' })
    render(<ConsentimentoDoCliente {...props} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Permitir' }))
    expect((await screen.findByRole('alert')).textContent).toContain('não vale mais')
    expect(a.ir).not.toHaveBeenCalled()
  })
  it('mostra o aviso e a reconexão', () => {
    render(<ConsentimentoDoCliente {...props} aviso="Este pedido diz ser do Claude, mas volta para mal.example." reconectando acoes={acoes()} />)
    expect(screen.getByRole('alert').textContent).toContain('mal.example')
    expect(screen.getByText(/substitui a anterior/)).toBeTruthy()
  })
})
