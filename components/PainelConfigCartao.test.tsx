import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelConfigCartao } from './PainelConfigCartao'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarConfigCartaoAcao: vi.fn(), salvarConfigCartaoContaAcao: vi.fn(), salvarApelidoBancoAcao: vi.fn(), atualizarAgoraAcao: vi.fn(), guardarItemIdAcao: vi.fn(), removerConexaoAcao: vi.fn() }))

describe('PainelConfigCartao', () => {
  it('sem cartão conectado vale a configuração da casa; volta para a lista', () => {
    render(<PainelConfigCartao config={{ fechamento: null, vencimento: 7 }} contar="vencimento" />)
    expect(screen.getByRole('region', { name: 'Cartão de crédito' })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Configurações/ }).getAttribute('href')).toBe('/contas/configuracoes')
  })
  it('com vários cartões, cada um tem as suas datas', () => {
    const cartoes = [
      { id: 'k1', nome: 'Nubank', config: { fechamento: null, vencimento: 7 } },
      { id: 'k2', nome: 'Inter', config: { fechamento: 8, vencimento: 15 } },
    ]
    render(<PainelConfigCartao config={{ fechamento: null, vencimento: 7 }} contar="vencimento" cartoes={cartoes} />)
    expect(screen.getByRole('region', { name: 'Cartão Nubank' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Cartão Inter' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Cartão de crédito' })).toBeNull()
    expect(screen.getAllByLabelText('A fatura vence no dia')).toHaveLength(2)
  })
  it('não traz os outros assuntos', () => {
    render(<PainelConfigCartao config={{ fechamento: null, vencimento: 7 }} contar="vencimento" />)
    expect(screen.queryByRole('button', { name: 'Atualizar agora' })).toBeNull()
    expect(screen.queryByText('Nomes dos bancos')).toBeNull()
  })
})
