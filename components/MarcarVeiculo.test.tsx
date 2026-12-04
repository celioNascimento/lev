import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { AcoesVeiculo } from '@/hooks/useMarcarVeiculo'
import { MarcarVeiculo } from './MarcarVeiculo'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/app/veiculos/acoes', () => ({ marcarCompraVeiculoAcao: vi.fn(), desmarcarCompraVeiculoAcao: vi.fn() }))

const acoes = (): AcoesVeiculo => ({ marcar: vi.fn(async () => ({ ok: true as const })), desmarcar: vi.fn(async () => ({ ok: true as const })) })
const opcoes = [{ id: 'v1', apelido: 'Argo' }, { id: 'v2', apelido: 'Moto' }]
const linha = { id: 't1', descricao: 'Posto Shell', veiculo: null, parcelada: false }

describe('MarcarVeiculo', () => {
  it('sem veículo ativo e sem marca, não aparece', () => {
    const { container } = render(<MarcarVeiculo linha={linha} opcoes={[]} acoes={acoes()} />)
    expect(container.textContent).toBe('')
  })

  it('marca a compra sugerindo o tipo pela descrição', async () => {
    const a = acoes()
    render(<MarcarVeiculo linha={linha} opcoes={opcoes} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: /É de um veículo\?/ }))
    expect((screen.getByLabelText('Tipo de gasto') as HTMLSelectElement).value).toBe('combustivel')
    fireEvent.click(screen.getByLabelText(/Fora da média/))
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como do veículo' }))
    await waitFor(() => expect(a.marcar).toHaveBeenCalledWith({ transacaoId: 't1', veiculoId: 'v1', tipo: 'combustivel', foraDaMedia: true, todasParcelas: false }))
  })

  it('parcelada oferece "todas as parcelas", já marcado', async () => {
    const a = acoes()
    render(<MarcarVeiculo linha={{ ...linha, descricao: 'Oficina 2/5', parcelada: true }} opcoes={opcoes} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: /É de um veículo\?/ }))
    expect((screen.getByLabelText(/todas as parcelas/) as HTMLInputElement).checked).toBe(true)
  })

  it('já marcada mostra o veículo e permite tirar', async () => {
    const a = acoes()
    render(<MarcarVeiculo linha={{ ...linha, veiculo: { veiculoId: 'v2', tipo: 'lavagem', foraDaMedia: false, gastoId: 'g1' } }} opcoes={opcoes} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: /Veículo: Moto/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Tirar do veículo' }))
    await waitFor(() => expect(a.desmarcar).toHaveBeenCalledWith({ transacaoId: 't1' }))
  })

  it('mostra o erro do servidor', async () => {
    const a = { ...acoes(), marcar: vi.fn(async () => ({ ok: false as const, erro: 'Essa compra já é de um projeto.' })) }
    render(<MarcarVeiculo linha={linha} opcoes={opcoes} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: /É de um veículo\?/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como do veículo' }))
    expect((await screen.findByRole('alert')).textContent).toContain('projeto')
  })
})
