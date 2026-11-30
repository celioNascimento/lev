import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FormNovoProjeto } from './FormNovoProjeto'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/app/projetos/acoes', () => ({ criarProjetoAcao: vi.fn() }))

describe('FormNovoProjeto', () => {
  it('só oferece os tipos que já têm tela (sem a meta de poupança)', () => {
    render(<FormNovoProjeto criar={vi.fn()} />)
    const opcoes = screen.getAllByRole('option').map((o) => o.textContent)
    expect(opcoes).toEqual(['Obra ou reforma', 'Compra grande', 'Viagem'])
  })

  it('envia nome e tipo e limpa o nome depois de criar', async () => {
    const criar = vi.fn(async () => ({ ok: true as const, id: 'novo-id' }))
    const aoCriar = vi.fn()
    render(<FormNovoProjeto criar={criar} aoCriar={aoCriar} />)
    fireEvent.change(screen.getByLabelText('Nome do projeto'), { target: { value: 'Reforma do banheiro' } })
    fireEvent.change(screen.getByLabelText('O que é'), { target: { value: 'viagem' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar projeto' }))
    await waitFor(() => expect(criar).toHaveBeenCalledWith({ nome: 'Reforma do banheiro', tipo: 'viagem' }))
    await waitFor(() => expect((screen.getByLabelText('Nome do projeto') as HTMLInputElement).value).toBe(''))
    expect(aoCriar).toHaveBeenCalledWith('novo-id')
  })

  it('mostra a mensagem de erro e mantém o que foi digitado', async () => {
    const criar = vi.fn(async () => ({ ok: false as const, erro: 'Escreva o nome do projeto.' }))
    render(<FormNovoProjeto criar={criar} />)
    fireEvent.change(screen.getByLabelText('Nome do projeto'), { target: { value: 'X' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar projeto' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Escreva o nome do projeto.')
    expect((screen.getByLabelText('Nome do projeto') as HTMLInputElement).value).toBe('X')
  })
})
