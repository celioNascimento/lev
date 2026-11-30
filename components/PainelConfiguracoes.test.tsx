import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelConfiguracoes } from './PainelConfiguracoes'
import { SECOES_MENU } from '@/lib/menu-topo'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarConfigCartaoAcao: vi.fn(), salvarConfigCartaoContaAcao: vi.fn(), salvarApelidoBancoAcao: vi.fn(), atualizarAgoraAcao: vi.fn(), guardarItemIdAcao: vi.fn(), removerConexaoAcao: vi.fn() }))

describe('PainelConfiguracoes', () => {
  it('cada atalho do menu que aponta para uma parte das Configurações tem o id dela na tela', () => {
    const { container } = render(<PainelConfiguracoes config={{ fechamento: null, vencimento: 7 }} contar="vencimento" />)
    const ancoras = SECOES_MENU.flatMap((s) => s.itens).flatMap((i) => (i.href?.startsWith('/contas/configuracoes#') ? [i.href.split('#')[1]] : []))
    expect(ancoras.length).toBeGreaterThan(0)
    for (const id of ancoras) expect(container.querySelector(`#${id}`), id).not.toBeNull()
  })

  it('tem o caminho para importar extratos', () => {
    render(<PainelConfiguracoes config={{ fechamento: 30, vencimento: 7 }} contar="vencimento" />)
    expect(screen.getByRole('link', { name: /^Importar extratos/ }).getAttribute('href')).toBe('/contas/importar')
  })
  it('mostra o cartão com o que está salvo e o caminho para as categorias', () => {
    render(<PainelConfiguracoes config={{ fechamento: null, vencimento: 7 }} contar="vencimento" />)
    expect(screen.getByRole('heading', { name: 'Configurações' })).toBeTruthy()
    expect(screen.getByText(/Nenhuma conta conectada/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Atualizar agora' })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Gerenciar categorias/ }).getAttribute('href')).toBe('/contas/categorias')
    expect(screen.getByRole('link', { name: /Mês/ }).getAttribute('href')).toBe('/contas')
  })
  it('com o endereço do dashboard, o botão abre em outra aba; sem ele, explica o que falta', () => {
    const { unmount } = render(<PainelConfiguracoes config={{ fechamento: null, vencimento: 7 }} contar="vencimento" enderecoDashboard="https://dashboard.pluggy.ai/applications/x/demo" />)
    const link = screen.getByRole('link', { name: 'Conectar no dashboard do Pluggy' }) as HTMLAnchorElement
    expect(link.href).toBe('https://dashboard.pluggy.ai/applications/x/demo')
    expect(link.target).toBe('_blank')
    expect(link.rel).toContain('noopener')
    expect(screen.queryByText(/ainda não foi configurado/)).toBeNull()
    unmount()
    render(<PainelConfiguracoes config={{ fechamento: null, vencimento: 7 }} contar="vencimento" />)
    expect(screen.queryByRole('link', { name: 'Conectar no dashboard do Pluggy' })).toBeNull()
    expect(screen.getByText(/PLUGGY_DASHBOARD_URL/)).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Já tem o Item ID?' })).toBeTruthy()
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
