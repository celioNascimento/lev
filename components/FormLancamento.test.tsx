import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FormLancamento } from './FormLancamento'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ criarLancamentoAcao: vi.fn(), atualizarLancamentoAcao: vi.fn() }))

const contas = [{ id: 'c1', nome: 'Dinheiro' }, { id: 'c2', nome: 'Nubank (cartão)' }]
const grupos = ['Alimentação', 'Presente', 'Outros']

describe('FormLancamento', () => {
  it('envia os campos digitados e limpa o formulário mantendo conta, tipo e data', async () => {
    const criar = vi.fn().mockResolvedValue({ ok: true })
    render(<FormLancamento contas={contas} grupos={grupos} hoje="2026-11-28" acoes={{ criar, atualizar: vi.fn() }} />)
    fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '12,50' } })
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Padaria' } })
    fireEvent.change(screen.getByLabelText('Categoria'), { target: { value: 'Alimentação' } })
    fireEvent.change(screen.getByLabelText(/Observação/), { target: { value: 'pão' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/Salvo/))
    expect(criar).toHaveBeenCalledWith({ contaId: 'c1', tipo: 'gasto', valor: '12,50', data: '2026-11-28', descricao: 'Padaria', grupo: 'Alimentação', nota: 'pão' })
    expect((screen.getByLabelText('Descrição') as HTMLInputElement).value).toBe('')
    expect(refresh).toHaveBeenCalled()
  })
  it('permite escolher entrada e outra conta', async () => {
    const criar = vi.fn().mockResolvedValue({ ok: true })
    render(<FormLancamento contas={contas} grupos={grupos} hoje="2026-11-28" acoes={{ criar, atualizar: vi.fn() }} />)
    fireEvent.click(screen.getByLabelText('Entrada'))
    fireEvent.change(screen.getByLabelText('Conta'), { target: { value: 'c2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))
    await waitFor(() => expect(criar).toHaveBeenCalledWith(expect.objectContaining({ contaId: 'c2', tipo: 'entrada' })))
  })
  it('mostra o erro e mantém o que foi digitado', async () => {
    const criar = vi.fn().mockResolvedValue({ ok: false, erro: 'Informe um valor maior que zero.' })
    render(<FormLancamento contas={contas} grupos={grupos} hoje="2026-11-28" acoes={{ criar, atualizar: vi.fn() }} />)
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Padaria' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/maior que zero/)
    expect((screen.getByLabelText('Descrição') as HTMLInputElement).value).toBe('Padaria')
  })
  it('editando: usa a ação de atualizar, trava a conta e avisa ao salvar', async () => {
    const atualizar = vi.fn().mockResolvedValue({ ok: true })
    const aoSalvar = vi.fn()
    render(<FormLancamento contas={contas} grupos={grupos} hoje="2026-11-28" aoSalvar={aoSalvar} acoes={{ criar: vi.fn(), atualizar }} editando={{ id: 'l1', contaId: 'c1', tipo: 'gasto', valor: '12,50', data: '2026-11-27', descricao: 'Padaria', grupo: 'Alimentação', nota: '' }} />)
    expect((screen.getByLabelText('Conta') as HTMLSelectElement).disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '15,00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => expect(aoSalvar).toHaveBeenCalled())
    expect(atualizar).toHaveBeenCalledWith(expect.objectContaining({ id: 'l1', valor: '15,00' }))
  })
  it('sem contas explica o que fazer', () => {
    render(<FormLancamento contas={[]} grupos={grupos} hoje="2026-11-28" />)
    expect(screen.getByText(/Crie uma conta/)).toBeTruthy()
  })
})
