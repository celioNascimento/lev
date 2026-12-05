import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { NomeBanco } from './NomeBanco'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarApelidoBancoAcao: vi.fn() }))

describe('NomeBanco', () => {
  it('abre a janela, salva o nome novo e fecha', async () => {
    const acao = vi.fn().mockResolvedValue({ ok: true })
    render(<NomeBanco nome="Nu Pagamentos S.A." original="Nu Pagamentos S.A." acao={acao} />)
    fireEvent.click(screen.getByRole('button', { name: 'Renomear Nu Pagamentos S.A.' }))
    expect(screen.getByText(/Nome no banco: Nu Pagamentos S.A./)).toBeTruthy()
    fireEvent.change(screen.getByLabelText(/Como aparece no Levia/), { target: { value: 'Nubank' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nome' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(acao).toHaveBeenCalledWith({ original: 'Nu Pagamentos S.A.', apelido: 'Nubank' })
  })
  it('mostra o erro e mantém a janela aberta', async () => {
    const acao = vi.fn().mockResolvedValue({ ok: false, erro: 'Falha ao salvar' })
    render(<NomeBanco nome="Nubank" original="Nu Pagamentos S.A." acao={acao} />)
    fireEvent.click(screen.getByRole('button', { name: 'Renomear Nubank' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nome' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/Falha ao salvar/)
    expect(screen.getByRole('dialog')).toBeTruthy()
  })
  it('Cancelar fecha sem salvar', () => {
    const acao = vi.fn()
    render(<NomeBanco nome="Nubank" original="Nu" acao={acao} />)
    fireEvent.click(screen.getByRole('button', { name: 'Renomear Nubank' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(acao).not.toHaveBeenCalled()
  })
})
