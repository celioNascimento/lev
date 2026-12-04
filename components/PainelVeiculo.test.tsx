import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Veiculo } from '@/lib/veiculos/tipos'
import { PainelVeiculo } from './PainelVeiculo'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => '/veiculos/v1' }))
vi.mock('@/app/veiculos/acoes', () => ({ atualizarVeiculoAcao: vi.fn(), criarVeiculoAcao: vi.fn(), arquivarVeiculoAcao: vi.fn(), apagarVeiculoAcao: vi.fn() }))

const base: Veiculo = { id: 'v1', tipo: 'carro', apelido: 'Argo', marca: null, modelo: null, ano: null, placa: null, combustivel: null, valorCompra: null, dataCompra: null, arquivado: false }

describe('PainelVeiculo', () => {
  it('mostra só os dados informados, com data e valor em português', () => {
    render(<PainelVeiculo veiculo={{ ...base, marca: 'Fiat', modelo: 'Argo', ano: 2021, placa: 'ABC1D23', combustivel: 'flex', valorCompra: 45000.5, dataCompra: '2024-01-10' }} />)
    expect(screen.getByText('Fiat Argo · 2021')).toBeTruthy()
    expect(screen.getByText('ABC1D23')).toBeTruthy()
    expect(screen.getByText('Flex')).toBeTruthy()
    expect(screen.getByText(/45\.000,50/)).toBeTruthy()
    expect(screen.getByText('10/01/2024')).toBeTruthy()
  })

  it('sem dados extras, convida a completar em Configurações', () => {
    render(<PainelVeiculo veiculo={base} />)
    expect(screen.getByText(/Complete os dados em Configurações/)).toBeTruthy()
    expect(screen.queryByText('Arquivado')).toBeNull()
  })

  it('veículo arquivado mostra a etiqueta', () => {
    render(<PainelVeiculo veiculo={{ ...base, arquivado: true }} />)
    expect(screen.getByText('Arquivado')).toBeTruthy()
  })
})
