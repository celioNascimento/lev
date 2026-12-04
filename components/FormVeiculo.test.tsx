import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Veiculo } from '@/lib/veiculos/tipos'
import { FormVeiculo, type AcoesVeiculo } from './FormVeiculo'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/app/veiculos/acoes', () => ({ criarVeiculoAcao: vi.fn(), atualizarVeiculoAcao: vi.fn() }))

const acoes = (o: Partial<AcoesVeiculo> = {}): AcoesVeiculo => ({
  criar: vi.fn(async () => ({ ok: true as const, id: 'novo-id' })),
  atualizar: vi.fn(async () => ({ ok: true as const })),
  ...o,
})

const existente: Veiculo = {
  id: 'v1', tipo: 'moto', apelido: 'Moto do Célio', marca: 'Honda', modelo: 'CG 160', ano: 2022, placa: 'ABC1D23',
  combustivel: 'flex', valorCompra: 15000.5, dataCompra: '2023-03-05', arquivado: false,
}

describe('FormVeiculo (novo)', () => {
  it('oferece carro e moto e os combustíveis', () => {
    render(<FormVeiculo acoes={acoes()} />)
    const opcoes = screen.getAllByRole('option').map((o) => o.textContent)
    expect(opcoes).toEqual(['Carro', 'Moto', 'Não informar', 'Gasolina', 'Etanol', 'Flex', 'Diesel', 'Elétrico'])
  })

  it('envia os dados, limpa o formulário e avisa o id do veículo novo', async () => {
    const a = acoes()
    const aoCriar = vi.fn()
    render(<FormVeiculo acoes={a} aoCriar={aoCriar} />)
    fireEvent.change(screen.getByLabelText('O que é'), { target: { value: 'moto' } })
    fireEvent.change(screen.getByLabelText('Apelido'), { target: { value: 'Moto' } })
    fireEvent.change(screen.getByLabelText('Placa (opcional)'), { target: { value: 'abc-1234' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar veículo' }))
    await waitFor(() => expect(a.criar).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'moto', apelido: 'Moto', placa: 'abc-1234', combustivel: '' })))
    await waitFor(() => expect((screen.getByLabelText('Apelido') as HTMLInputElement).value).toBe(''))
    expect(aoCriar).toHaveBeenCalledWith('novo-id')
  })

  it('mostra o erro e mantém o que foi digitado', async () => {
    const a = acoes({ criar: vi.fn(async () => ({ ok: false as const, erro: 'Dê um apelido ao veículo (ex.: Carro da família).' })) })
    render(<FormVeiculo acoes={a} />)
    fireEvent.change(screen.getByLabelText('Marca (opcional)'), { target: { value: 'Fiat' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar veículo' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Dê um apelido')
    expect((screen.getByLabelText('Marca (opcional)') as HTMLInputElement).value).toBe('Fiat')
  })
})

describe('FormVeiculo (editar)', () => {
  it('abre com os dados do veículo e o valor em reais', () => {
    render(<FormVeiculo veiculo={existente} acoes={acoes()} />)
    expect((screen.getByLabelText('Apelido') as HTMLInputElement).value).toBe('Moto do Célio')
    expect((screen.getByLabelText('Ano (opcional)') as HTMLInputElement).value).toBe('2022')
    expect((screen.getByLabelText('Valor da compra (opcional)') as HTMLInputElement).value).toBe('15000,50')
    expect((screen.getByLabelText('Data da compra (opcional)') as HTMLInputElement).value).toBe('2023-03-05')
  })

  it('salva com o id e mantém os campos', async () => {
    const a = acoes()
    render(<FormVeiculo veiculo={existente} acoes={a} />)
    fireEvent.change(screen.getByLabelText('Apelido'), { target: { value: 'Moto nova' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(a.atualizar).toHaveBeenCalledWith(expect.objectContaining({ id: 'v1', apelido: 'Moto nova', tipo: 'moto' })))
    expect(a.criar).not.toHaveBeenCalled()
    expect((await screen.findByRole('status')).textContent).toBe('Salvo.')
    expect((screen.getByLabelText('Apelido') as HTMLInputElement).value).toBe('Moto nova')
  })
})
