import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ListaImportacoes } from './ListaImportacoes'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/importar/acoes', () => ({ desfazerImportacaoAcao: vi.fn() }))

const lotes = [{ id: 'l1', arquivo: 'ago.csv', quantidade: 12, criadaEm: '2026-11-30T15:00:00Z', contaNome: 'Nubank' }]

describe('ListaImportacoes', () => {
  it('sem importações, avisa', () => {
    render(<ListaImportacoes lotes={[]} desfazer={vi.fn()} />)
    expect(screen.getByText(/Nenhuma importação/)).toBeTruthy()
  })
  it('pede confirmação antes de apagar e só então chama o servidor', async () => {
    const desfazer = vi.fn().mockResolvedValue({ ok: true, dados: null })
    render(<ListaImportacoes lotes={lotes} desfazer={desfazer} />)
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(desfazer).not.toHaveBeenCalled()
    expect(screen.getByText(/Apagar os 12 lançamentos/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Sim, apagar' }))
    await waitFor(() => expect(desfazer).toHaveBeenCalledWith('l1'))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
  })
  it('"Não" cancela sem chamar o servidor', () => {
    const desfazer = vi.fn()
    render(<ListaImportacoes lotes={lotes} desfazer={desfazer} />)
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    fireEvent.click(screen.getByRole('button', { name: 'Não' }))
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeTruthy()
    expect(desfazer).not.toHaveBeenCalled()
  })
  it('mostra o erro do servidor', async () => {
    render(<ListaImportacoes lotes={lotes} desfazer={vi.fn().mockResolvedValue({ ok: false, erro: 'Importação não encontrada.' })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sim, apagar' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/não encontrada/)
  })
})
