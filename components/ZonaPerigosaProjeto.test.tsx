import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ZonaPerigosaProjeto } from './ZonaPerigosaProjeto'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push }) }))
vi.mock('@/app/projetos/acoes', () => ({ apagarProjetoAcao: vi.fn() }))

const projeto = { id: 'p1', nome: 'Reforma' }

describe('ZonaPerigosaProjeto', () => {
  beforeEach(() => push.mockClear())

  it('explica o que some e não apaga sem confirmar', () => {
    const apagar = vi.fn(async () => ({ ok: true as const }))
    render(<ZonaPerigosaProjeto projeto={projeto} apagar={apagar} />)
    expect(screen.getByRole('region', { name: 'Zona de perigo' })).toBeTruthy()
    expect(screen.getByText(/itens e o previsto/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Apagar projeto' }))
    expect(apagar).not.toHaveBeenCalled()
    expect(screen.getByText(/Apagar “Reforma” de vez\?/)).toBeTruthy()
  })

  it('"Não, manter" volta atrás sem apagar', () => {
    const apagar = vi.fn(async () => ({ ok: true as const }))
    render(<ZonaPerigosaProjeto projeto={projeto} apagar={apagar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar projeto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Não, manter' }))
    expect(screen.getByRole('button', { name: 'Apagar projeto' })).toBeTruthy()
    expect(apagar).not.toHaveBeenCalled()
  })

  it('confirmado, apaga e volta para a lista de projetos', async () => {
    const apagar = vi.fn(async () => ({ ok: true as const }))
    render(<ZonaPerigosaProjeto projeto={projeto} apagar={apagar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar projeto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sim, apagar o projeto' }))
    await waitFor(() => expect(apagar).toHaveBeenCalledWith('p1'))
    await waitFor(() => expect(push).toHaveBeenCalledWith('/projetos'))
  })

  it('se der erro, mostra a mensagem e não sai da tela', async () => {
    const apagar = vi.fn(async () => ({ ok: false as const, erro: 'Projeto não encontrado.' }))
    render(<ZonaPerigosaProjeto projeto={projeto} apagar={apagar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar projeto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sim, apagar o projeto' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Projeto não encontrado.')
    expect(push).not.toHaveBeenCalled()
  })
})
