import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelConfiguracoes } from './PainelConfiguracoes'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarConfigCartaoAcao: vi.fn(), salvarConfigCartaoContaAcao: vi.fn(), salvarApelidoBancoAcao: vi.fn(), atualizarAgoraAcao: vi.fn(), guardarItemIdAcao: vi.fn(), removerConexaoAcao: vi.fn() }))

describe('PainelConfiguracoes', () => {
  it('mostra o cartão com o que está salvo e o caminho para as categorias', () => {
    render(<PainelConfiguracoes config={{ fechamento: null, vencimento: 7 }} contar="vencimento" />)
    expect(screen.getByRole('heading', { name: 'Configurações' })).toBeTruthy()
    expect(screen.getByText(/Nenhuma conta conectada/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Atualizar agora' })).toBeTruthy()
    const link = screen.getByRole('link', { name: 'Adicionar banco no Meu Pluggy' }) as HTMLAnchorElement
    expect(link.href).toBe('https://meu.pluggy.ai/connections')
    expect(link.target).toBe('_blank')
    expect(link.rel).toContain('noopener')
    expect(screen.getByRole('link', { name: /Gerenciar categorias/ }).getAttribute('href')).toBe('/contas/categorias')
    expect(screen.getByRole('link', { name: /Mês/ }).getAttribute('href')).toBe('/contas')
  })
  it('com vários cartões, cada um tem as suas datas', () => {
    const cartoes = [
      { id: 'k1', nome: 'Nubank', config: { fechamento: null, vencimento: 7 } },
      { id: 'k2', nome: 'Inter', config: { fechamento: 8, vencimento: 15 } },
    ]
    render(<PainelConfiguracoes config={{ fechamento: null, vencimento: 7 }} contar="vencimento" cartoes={cartoes} />)
    expect(screen.getByRole('region', { name: 'Cartão Nubank' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Cartão Inter' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Cartão de crédito' })).toBeNull()
    expect(screen.getAllByLabelText('A fatura vence no dia')).toHaveLength(2)
  })
})
