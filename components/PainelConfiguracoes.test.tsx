import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelConfiguracoes } from './PainelConfiguracoes'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarConfigCartaoAcao: vi.fn(), salvarApelidoBancoAcao: vi.fn() }))

describe('PainelConfiguracoes', () => {
  it('mostra o cartão com o que está salvo e o caminho para as categorias', () => {
    render(<PainelConfiguracoes config={{ fechamento: null, vencimento: 7 }} contar="vencimento" />)
    expect(screen.getByRole('heading', { name: 'Configurações' })).toBeTruthy()
    expect((screen.getByRole('radio', { name: /No mês do pagamento/ }) as HTMLInputElement).checked).toBe(true)
    expect(screen.getByText(/Nenhuma conta conectada/)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Gerenciar categorias/ }).getAttribute('href')).toBe('/contas/categorias')
    expect(screen.getByRole('link', { name: /Mês/ }).getAttribute('href')).toBe('/contas')
  })
})
