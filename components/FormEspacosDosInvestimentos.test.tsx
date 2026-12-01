import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FormEspacosDosInvestimentos } from './FormEspacosDosInvestimentos'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ previaMoverInvestimentoAcao: vi.fn(), moverInvestimentoAcao: vi.fn() }))

const investimentos = [
  { id: 'i1', nome: 'CDB Nu', rotulo: 'CDB', espaco: 'familia' as const },
  { id: 'i2', nome: 'Tesouro', rotulo: 'Tesouro Direto', espaco: 'meu' as const },
]
const previaOk = { diasHistorico: 5, categorias: 1 }

describe('FormEspacosDosInvestimentos', () => {
  it('mostra onde cada aplicação está e oferece o espaço oposto', () => {
    render(<FormEspacosDosInvestimentos investimentos={investimentos} previa={vi.fn()} mover={vi.fn()} />)
    expect(screen.getByText(/CDB · está em Família/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Mover para Meu' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Mover para Família' })).toBeTruthy()
  })
  it('só move depois de mostrar o que vai junto e a pessoa confirmar', async () => {
    const previa = vi.fn(async () => ({ ok: true as const, executado: false, previa: previaOk }))
    const mover = vi.fn(async () => ({ ok: true as const, executado: true, previa: previaOk }))
    render(<FormEspacosDosInvestimentos investimentos={investimentos} previa={previa} mover={mover} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mover para Meu' }))
    expect(previa).toHaveBeenCalledWith({ investimentoId: 'i1', destino: 'meu' })
    expect(mover).not.toHaveBeenCalled()
    expect(await screen.findByText(/5 dias de histórico vão junto/)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(mover).toHaveBeenCalledWith({ investimentoId: 'i1', destino: 'meu' })
    expect(await screen.findByText('Pronto, movido para Meu.')).toBeTruthy()
    expect(refresh).toHaveBeenCalled()
  })
  it('cancelar não move nada', async () => {
    const previa = vi.fn(async () => ({ ok: true as const, executado: false, previa: previaOk }))
    const mover = vi.fn()
    render(<FormEspacosDosInvestimentos investimentos={investimentos} previa={previa} mover={mover} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mover para Meu' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))
    expect(mover).not.toHaveBeenCalled()
  })
  it('mostra o erro do servidor e volta ao início', async () => {
    const previa = vi.fn(async () => ({ ok: false as const, erro: 'Este investimento já está neste espaço.' }))
    render(<FormEspacosDosInvestimentos investimentos={investimentos} previa={previa} mover={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mover para Meu' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/já está neste espaço/)
  })
  it('sem investimentos, avisa', () => {
    render(<FormEspacosDosInvestimentos investimentos={[]} previa={vi.fn()} mover={vi.fn()} />)
    expect(screen.getByText('Nenhum investimento ainda.')).toBeTruthy()
  })
})
