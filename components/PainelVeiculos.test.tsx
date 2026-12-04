import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Veiculo } from '@/lib/veiculos/tipos'
import { PainelVeiculos } from './PainelVeiculos'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => '/veiculos' }))
vi.mock('@/app/veiculos/acoes', () => ({ criarVeiculoAcao: vi.fn(), atualizarVeiculoAcao: vi.fn(), adicionarCnhAcao: vi.fn(), renovarVencimentoAcao: vi.fn(), corrigirVencimentoAcao: vi.fn(), apagarVencimentoAcao: vi.fn(), criarContaDoVencimentoAcao: vi.fn() }))

const v = (o: Partial<Veiculo>): Veiculo => ({
  id: 'x', tipo: 'carro', apelido: 'Carro', marca: null, modelo: null, ano: null, placa: null, combustivel: null, valorCompra: null, dataCompra: null, arquivado: false, ...o,
})

describe('PainelVeiculos', () => {
  it('sem veículos, abre o formulário e explica', () => {
    render(<PainelVeiculos veiculos={[]} />)
    expect(screen.getByText(/ainda não tem veículos/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Criar veículo' })).toBeTruthy()
  })

  it('lista os ativos com descrição e placa formatada, e leva ao veículo', () => {
    render(<PainelVeiculos veiculos={[{ veiculo: v({ id: 'a1', apelido: 'Argo', marca: 'Fiat', modelo: 'Argo', ano: 2021, placa: 'ABC1234' }) }]} />)
    const link = screen.getByRole('link', { name: /Argo/ })
    expect(link.getAttribute('href')).toBe('/veiculos/a1')
    expect(screen.getByText('Carro · Fiat Argo · 2021')).toBeTruthy()
    expect(screen.getByText('ABC-1234')).toBeTruthy()
  })

  it('arquivados ficam fora da lista ativa, em seção própria', () => {
    render(<PainelVeiculos veiculos={[{ veiculo: v({ id: 'a', apelido: 'Ativo' }) }, { veiculo: v({ id: 'b', apelido: 'Vendido', arquivado: true }) }]} />)
    expect(screen.getByText('Arquivados (1)')).toBeTruthy()
    const ativa = screen.getByRole('region', { name: 'Seus veículos' })
    expect(ativa.textContent).toContain('Ativo')
    expect(ativa.textContent).not.toContain('Vendido')
  })

  it('só arquivados: avisa que não há ativo', () => {
    render(<PainelVeiculos veiculos={[{ veiculo: v({ arquivado: true }) }]} />)
    expect(screen.getByText(/Nenhum veículo ativo/)).toBeTruthy()
  })

  it('a CNH só aparece onde a tela manda (Meu e Tudo), nunca na Família', () => {
    const { unmount } = render(<PainelVeiculos veiculos={[]} />)
    expect(screen.queryByRole('region', { name: 'CNH' })).toBeNull()
    unmount()
    render(<PainelVeiculos veiculos={[]} mostrarCnh />)
    expect(screen.getByRole('button', { name: 'Cadastrar CNH' })).toBeTruthy()
  })

  it('mostra o selo de atenção só nos veículos que têm algo vencido ou perto', () => {
    render(<PainelVeiculos veiculos={[{ veiculo: v({ id: 'a', apelido: 'Carro A' }), atencao: 2 }, { veiculo: v({ id: 'b', apelido: 'Carro B' }), atencao: 0 }, { veiculo: v({ id: 'c', apelido: 'Carro C' }), atencao: 1 }]} />)
    expect(screen.getByText('2 pedem atenção')).toBeTruthy()
    expect(screen.getByText('1 pede atenção')).toBeTruthy()
    expect(screen.getAllByText(/pede/)).toHaveLength(2)
  })
})
