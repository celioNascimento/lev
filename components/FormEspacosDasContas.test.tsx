import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FormEspacosDasContas } from './FormEspacosDasContas'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ previaMoverContaAcao: vi.fn(), moverContaAcao: vi.fn() }))

const contas = [
  { id: 'c1', nome: 'Nubank', rotulo: 'Conta final 8086', espaco: 'familia' as const },
  { id: 'c2', nome: 'Cartão roxo', rotulo: 'Cartão de crédito', espaco: 'meu' as const },
]
const previaOk = { movimentacoes: 2, tagsDesfeitas: 1, gastosProjetoDesfeitos: 0, pagamentosDesligados: 0, regrasCopiadas: 0, categoriasCopiadas: 0 }

describe('FormEspacosDasContas', () => {
  it('mostra onde cada conta está e oferece o espaço oposto', () => {
    render(<FormEspacosDasContas contas={contas} previa={vi.fn()} mover={vi.fn()} />)
    expect(screen.getByText(/Conta final 8086 · está em Família/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Mover para Meu' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Mover para Família' })).toBeTruthy()
  })
  it('só move depois de mostrar o que muda e a pessoa confirmar', async () => {
    const previa = vi.fn(async () => ({ ok: true as const, executado: false, previa: previaOk }))
    const mover = vi.fn(async () => ({ ok: true as const, executado: true, previa: previaOk }))
    render(<FormEspacosDasContas contas={contas} previa={previa} mover={mover} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mover para Meu' }))
    expect(previa).toHaveBeenCalledWith({ contaId: 'c1', destino: 'meu' })
    expect(mover).not.toHaveBeenCalled()
    expect(await screen.findByText(/2 movimentações vão junto/)).toBeTruthy()
    expect(screen.getByText(/1 marca \(tag\) será tirada/)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(mover).toHaveBeenCalledWith({ contaId: 'c1', destino: 'meu' })
    expect(await screen.findByText('Pronto, movida para Meu.')).toBeTruthy()
    expect(refresh).toHaveBeenCalled()
  })
  it('cancelar não move nada', async () => {
    const previa = vi.fn(async () => ({ ok: true as const, executado: false, previa: previaOk }))
    const mover = vi.fn()
    render(<FormEspacosDasContas contas={contas} previa={previa} mover={mover} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mover para Meu' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))
    expect(mover).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Mover para Meu' })).toBeTruthy()
  })
  it('mostra o erro do servidor e volta ao início', async () => {
    const previa = vi.fn(async () => ({ ok: false as const, erro: 'Esta conta tem um saque ligado a outra conta.' }))
    render(<FormEspacosDasContas contas={contas} previa={previa} mover={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mover para Meu' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/saque ligado/)
    expect(screen.getByRole('button', { name: 'Mover para Meu' })).toBeTruthy()
  })
})
