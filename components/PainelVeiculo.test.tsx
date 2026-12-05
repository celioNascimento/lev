import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Veiculo } from '@/lib/veiculos/tipos'
import { PainelVeiculo } from './PainelVeiculo'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => '/veiculos/v1' }))
vi.mock('@/app/veiculos/acoes', () => ({
  atualizarVeiculoAcao: vi.fn(), criarVeiculoAcao: vi.fn(), arquivarVeiculoAcao: vi.fn(), apagarVeiculoAcao: vi.fn(),
  registrarAbastecimentoAcao: vi.fn(), atualizarAbastecimentoAcao: vi.fn(), apagarAbastecimentoAcao: vi.fn(), registrarKmAcao: vi.fn(), apagarLeituraKmAcao: vi.fn(),
  marcarCompraVeiculoAcao: vi.fn(), desmarcarCompraVeiculoAcao: vi.fn(), lancarGastoVeiculoAcao: vi.fn(), completarAbastecimentoAcao: vi.fn(),
  criarPlanosAcao: vi.fn(), atualizarPlanoAcao: vi.fn(), apagarPlanoAcao: vi.fn(), registrarServicoAcao: vi.fn(), apagarServicoAcao: vi.fn(),
  adicionarVencimentoAcao: vi.fn(), adicionarCnhAcao: vi.fn(), renovarVencimentoAcao: vi.fn(), corrigirVencimentoAcao: vi.fn(), apagarVencimentoAcao: vi.fn(), criarContaDoVencimentoAcao: vi.fn(),
}))

const vazio = { leituras: [], abastecimentos: [], hoje: '2026-12-04' }
const base: Veiculo = { id: 'v1', tipo: 'carro', apelido: 'Argo', marca: null, modelo: null, ano: null, placa: null, combustivel: null, valorCompra: null, dataCompra: null, arquivado: false }

describe('PainelVeiculo', () => {
  it('mostra só os dados informados, com data e valor em português', () => {
    render(<PainelVeiculo veiculo={{ ...base, marca: 'Fiat', modelo: 'Argo', ano: 2021, placa: 'ABC1D23', combustivel: 'flex', valorCompra: 45000.5, dataCompra: '2024-01-10' }} {...vazio} />)
    expect(screen.getByText('Fiat Argo · 2021')).toBeTruthy()
    expect(screen.getByText('ABC1D23')).toBeTruthy()
    expect(screen.getByText('Flex')).toBeTruthy()
    expect(screen.getByText(/45\.000,50/)).toBeTruthy()
    expect(screen.getByText('10/01/2024')).toBeTruthy()
  })

  it('sem dados extras, convida a completar em Configurações', () => {
    render(<PainelVeiculo veiculo={base} {...vazio} />)
    expect(screen.getByText(/Complete os dados em Configurações/)).toBeTruthy()
    expect(screen.queryByText('Arquivado')).toBeNull()
  })

  it('veículo arquivado mostra a etiqueta', () => {
    render(<PainelVeiculo veiculo={{ ...base, arquivado: true }} {...vazio} />)
    expect(screen.getByText('Arquivado')).toBeTruthy()
  })

  it('sem registros, o topo mostra "Sem dados" e a lista convida a registrar', () => {
    render(<PainelVeiculo veiculo={base} {...vazio} />)
    expect(screen.getAllByText('Sem dados')).toHaveLength(3)
    expect(screen.getByText(/Ainda sem km/)).toBeTruthy()
    expect(screen.getByText(/Nenhum registro ainda/)).toBeTruthy()
  })

  it('mostra o consumo médio no topo; o elétrico usa kWh', () => {
    const abastecimentos = [
      { id: 'a1', data: '2026-11-01', quantidade: 40, km: 1000, tanqueCheio: true },
      { id: 'a2', data: '2026-11-15', quantidade: 40, km: 1400, tanqueCheio: true },
    ]
    const { unmount } = render(<PainelVeiculo veiculo={{ ...base, combustivel: 'flex' }} {...vazio} abastecimentos={abastecimentos} />)
    expect(screen.getAllByText('10,0 km/l')).toHaveLength(1)
    expect(screen.getAllByText('1.400 km').length).toBeGreaterThan(0)
    unmount()
    render(<PainelVeiculo veiculo={{ ...base, combustivel: 'eletrico' }} {...vazio} abastecimentos={abastecimentos} aba="uso" />)
    expect(screen.getAllByText('10,0 km/kWh')).toHaveLength(1)
    expect(screen.getByRole('button', { name: '+ Registrar carga' })).toBeTruthy()
  })

  it('abrir="abastecer" abre o formulário de abastecimento; abrir="km" abre o de km', () => {
    const { unmount } = render(<PainelVeiculo veiculo={base} {...vazio} abrir="abastecer" />)
    expect(screen.getByRole('button', { name: 'Registrar abastecimento' })).toBeTruthy()
    unmount()
    render(<PainelVeiculo veiculo={base} {...vazio} abrir="km" />)
    expect(screen.getByRole('button', { name: 'Salvar km' })).toBeTruthy()
  })

  it('abre no Resumo; ?aba= e os formulários escolhem a aba', () => {
    const { unmount } = render(<PainelVeiculo veiculo={base} {...vazio} />)
    expect(screen.getByRole('tab', { name: 'Resumo' }).getAttribute('aria-selected')).toBe('true')
    unmount()
    const outra = render(<PainelVeiculo veiculo={base} {...vazio} aba="custos" />)
    expect(screen.getByRole('tab', { name: 'Custos' }).getAttribute('aria-selected')).toBe('true')
    outra.unmount()
    render(<PainelVeiculo veiculo={base} {...vazio} aba="resumo" abrir="km" />)
    expect(screen.getByRole('tab', { name: 'Uso' }).getAttribute('aria-selected')).toBe('true')
  })

  it('o Resumo mostra km atual e último abastecimento', () => {
    const abastecimentos = [
      { id: 'a1', data: '2026-11-01', quantidade: 40, km: 1000, tanqueCheio: true },
      { id: 'a2', data: '2026-11-15', quantidade: 35.5, km: 1400, tanqueCheio: true },
    ]
    render(<PainelVeiculo veiculo={{ ...base, combustivel: 'flex' }} {...vazio} abastecimentos={abastecimentos} />)
    expect(screen.getByText('1.400 km · 15/11/2026')).toBeTruthy()
    expect(screen.getByText('15/11/2026 · 35,5 L')).toBeTruthy()
  })

  it('o ponto aparece em Manutenção quando há item pedindo atenção', () => {
    const manutencao = { planos: [], servicos: [], sugestoes: [], atencao: 2 }
    render(<PainelVeiculo veiculo={base} {...vazio} manutencao={manutencao} />)
    expect(screen.getByRole('tab', { name: /Manutenção/ }).querySelector('[role="img"]')).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Custos/ }).querySelector('[role="img"]')).toBeNull()
  })
})
