import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelAdicionarBanco } from './PainelAdicionarBanco'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarConfigCartaoAcao: vi.fn(), salvarConfigCartaoContaAcao: vi.fn(), salvarApelidoBancoAcao: vi.fn(), atualizarAgoraAcao: vi.fn(), guardarItemIdAcao: vi.fn(), removerConexaoAcao: vi.fn(), registrarConsentimentoBancoAcao: vi.fn(), retirarConsentimentoBancoAcao: vi.fn() }))

describe('PainelAdicionarBanco', () => {
  it('mostra os passos, o campo do Item ID, o atualizar agora e volta para a lista', () => {
    render(<PainelAdicionarBanco />)
    expect(screen.getByRole('heading', { name: 'Adicionar outro banco' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Atualizar agora' })).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Já tem o Item ID?' })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Configurações/ }).getAttribute('href')).toBe('/contas/configuracoes')
  })
  it('com o endereço do dashboard, o botão abre em outra aba; sem ele, explica o que falta', () => {
    const { unmount } = render(<PainelAdicionarBanco enderecoDashboard="https://dashboard.pluggy.ai/applications/x/demo" />)
    const link = screen.getByRole('link', { name: 'Conectar no dashboard do Pluggy' }) as HTMLAnchorElement
    expect(link.href).toBe('https://dashboard.pluggy.ai/applications/x/demo')
    expect(link.target).toBe('_blank')
    expect(link.rel).toContain('noopener')
    expect(screen.queryByText(/ainda não foi configurado/)).toBeNull()
    unmount()
    render(<PainelAdicionarBanco />)
    expect(screen.queryByRole('link', { name: 'Conectar no dashboard do Pluggy' })).toBeNull()
    expect(screen.getByText(/PLUGGY_DASHBOARD_URL/)).toBeTruthy()
  })
})
