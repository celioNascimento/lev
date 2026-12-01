import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelNomesBancos } from './PainelNomesBancos'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarConfigCartaoAcao: vi.fn(), salvarConfigCartaoContaAcao: vi.fn(), salvarApelidoBancoAcao: vi.fn(), atualizarAgoraAcao: vi.fn(), guardarItemIdAcao: vi.fn(), removerConexaoAcao: vi.fn() }))

describe('PainelNomesBancos', () => {
  it('explica o apelido, mostra cada conta e volta para a lista', () => {
    render(<PainelNomesBancos bancos={[{ original: 'Conta Alfa', apelido: null, rotulo: 'Conta final 1234' }]} />)
    expect(screen.getByRole('heading', { name: 'Nomes dos bancos' })).toBeTruthy()
    expect(screen.getByText(/Dê um nome curto/)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Configurações/ }).getAttribute('href')).toBe('/contas/configuracoes')
    expect(screen.getByText(/Conta final 1234/)).toBeTruthy()
  })
  it('não traz os outros assuntos', () => {
    render(<PainelNomesBancos />)
    expect(screen.getByText(/Nenhuma conta conectada/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Atualizar agora' })).toBeNull()
    expect(screen.queryAllByLabelText('A fatura vence no dia')).toHaveLength(0)
  })
})
