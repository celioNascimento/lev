import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ListaLancamentos } from './ListaLancamentos'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/app/contas/acoes', () => ({ criarContaDaSaidaAcao: vi.fn(), vincularAoExtratoAcao: vi.fn(), apagarLancamentoAcao: vi.fn(), criarLancamentoAcao: vi.fn(), atualizarLancamentoAcao: vi.fn() }))

const l = { id: 'l1', contaId: 'c1', conta: 'Dinheiro', contaTipo: 'BANK' as const, descricao: 'Padaria', valor: 12.5, tipo: 'gasto' as const, dia: '2026-11-27', grupo: 'Alimentação', nota: 'pão e leite' }
const props = { contas: [{ id: 'c1', nome: 'Dinheiro' }], grupos: ['Alimentação', 'Outros'], hoje: '2026-11-28' }

describe('ListaLancamentos', () => {
  it('mostra descrição, data, conta, categoria, observação e valor', () => {
    render(<ListaLancamentos lancamentos={[l]} {...props} />)
    expect(screen.getByText('Padaria')).toBeTruthy()
    expect(screen.getByText(/27\/11\/2026 · Dinheiro · Alimentação/)).toBeTruthy()
    expect(screen.getByText('pão e leite')).toBeTruthy()
    expect(screen.getByText(/12,50/)).toBeTruthy()
  })
  it('vazio explica', () => {
    render(<ListaLancamentos lancamentos={[]} {...props} />)
    expect(screen.getByText('Nada lançado à mão ainda.')).toBeTruthy()
  })
  it('apagar pede confirmação antes de chamar a ação', async () => {
    const apagar = vi.fn().mockResolvedValue({ ok: true })
    render(<ListaLancamentos lancamentos={[l]} {...props} apagar={apagar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar Padaria' }))
    expect(apagar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Não' }))
    expect(screen.getByRole('button', { name: 'Apagar Padaria' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Apagar Padaria' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sim, apagar' }))
    await waitFor(() => expect(apagar).toHaveBeenCalledWith('l1'))
  })
  it('mostra o erro de apagar', async () => {
    const apagar = vi.fn().mockResolvedValue({ ok: false, erro: 'Só dá para apagar o que você lançou à mão.' })
    render(<ListaLancamentos lancamentos={[l]} {...props} apagar={apagar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar Padaria' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sim, apagar' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/lançou à mão/)
  })
  it('editar abre a janela já preenchida', () => {
    render(<ListaLancamentos lancamentos={[l]} {...props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Editar Padaria' }))
    expect(screen.getByRole('dialog', { name: 'Editar lançamento' })).toBeTruthy()
    expect((screen.getByLabelText('Valor (R$)') as HTMLInputElement).value).toBe('12,5')
    expect((screen.getByLabelText('Descrição') as HTMLInputElement).value).toBe('Padaria')
  })

  it('gasto lançado à mão ganha "É uma conta a pagar?" quando há dados; entrada e lista sem dados, não', () => {
    const dados = { hoje: '2026-11-28', ligadas: [], abertas: [] }
    const { rerender } = render(<ListaLancamentos lancamentos={[l]} {...props} contaDaSaida={dados} />)
    expect(screen.getByRole('button', { name: /É uma conta a pagar\?/ })).toBeTruthy()
    rerender(<ListaLancamentos lancamentos={[{ ...l, tipo: 'entrada' as const }]} {...props} contaDaSaida={dados} />)
    expect(screen.queryByRole('button', { name: /É uma conta a pagar\?/ })).toBeNull()
    rerender(<ListaLancamentos lancamentos={[l]} {...props} />)
    expect(screen.queryByRole('button', { name: /É uma conta a pagar\?/ })).toBeNull()
  })
  it('gasto já ligado a uma conta não mostra o botão', () => {
    render(<ListaLancamentos lancamentos={[l]} {...props} contaDaSaida={{ hoje: '2026-11-28', ligadas: ['l1'], abertas: [] }} />)
    expect(screen.queryByRole('button', { name: /É uma conta a pagar\?/ })).toBeNull()
  })
})
