import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FormMoverProjeto } from './FormMoverProjeto'

const refresh = vi.fn()
const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh, push }) }))
vi.mock('@/app/projetos/acoes', () => ({ previaMoverProjetoAcao: vi.fn(), moverProjetoAcao: vi.fn() }))

const previaOk = { itens: 2, previstos: 3, notas: 0, links: 1, gastosDesfeitos: 3 }

beforeEach(() => { refresh.mockClear(); push.mockClear() })

describe('FormMoverProjeto', () => {
  it('mostra onde o projeto está e oferece o espaço oposto', () => {
    render(<FormMoverProjeto projetoId="p1" espaco="familia" temEspacos previa={vi.fn()} mover={vi.fn()} />)
    expect(screen.getByText(/está em/).textContent).toMatch(/Família/)
    expect(screen.getByRole('button', { name: 'Mover para Meu' })).toBeTruthy()
  })
  it('não aparece quando a pessoa só tem um espaço', () => {
    const { container } = render(<FormMoverProjeto projetoId="p1" espaco="familia" temEspacos={false} previa={vi.fn()} mover={vi.fn()} />)
    expect(container.textContent).toBe('')
  })
  it('só move depois de mostrar o aviso dos gastos e a pessoa confirmar', async () => {
    const previa = vi.fn(async () => ({ ok: true as const, executado: false, previa: previaOk }))
    const mover = vi.fn(async () => ({ ok: true as const, executado: true, previa: previaOk }))
    render(<FormMoverProjeto projetoId="p1" espaco="familia" temEspacos gastoTotal={2000} previa={previa} mover={mover} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mover para Meu' }))
    expect(previa).toHaveBeenCalledWith({ projetoId: 'p1', destino: 'meu' })
    expect(mover).not.toHaveBeenCalled()
    expect(await screen.findByText(/2 itens vão junto/)).toBeTruthy()
    expect(screen.getByText(/3 gastos reais ligados ao projeto serão desfeitos/).textContent).toMatch(/R\$\s?2\.000,00/)
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(mover).toHaveBeenCalledWith({ projetoId: 'p1', destino: 'meu' })
    expect(await screen.findByText('Pronto, movido para Meu.')).toBeTruthy()
    expect(push).toHaveBeenCalledWith('/projetos')
  })
  it('cancelar não move nada', async () => {
    const previa = vi.fn(async () => ({ ok: true as const, executado: false, previa: previaOk }))
    const mover = vi.fn()
    render(<FormMoverProjeto projetoId="p1" espaco="meu" temEspacos previa={previa} mover={mover} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mover para Família' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))
    expect(mover).not.toHaveBeenCalled()
    expect(push).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Mover para Família' })).toBeTruthy()
  })
  it('mostra o erro do servidor e volta ao início', async () => {
    const previa = vi.fn(async () => ({ ok: false as const, erro: 'Este projeto já está neste espaço.' }))
    render(<FormMoverProjeto projetoId="p1" espaco="familia" temEspacos previa={previa} mover={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mover para Meu' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/já está neste espaço/)
    expect(screen.getByRole('button', { name: 'Mover para Meu' })).toBeTruthy()
  })
})
