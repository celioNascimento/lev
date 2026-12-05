import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AceiteDosTextos } from './AceiteDosTextos'
import type { SituacaoDoAceite } from '@/services/aceite'

const replace = vi.fn()
const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, refresh }) }))
vi.mock('@/app/aceite/acoes', () => ({ aceitarTextosAcao: vi.fn() }))
vi.mock('@/services/autenticacao', () => ({ sair: vi.fn() }))

beforeEach(() => { replace.mockClear(); refresh.mockClear() })
afterEach(cleanup)

const adulto: SituacaoDoAceite = { papel: 'adulto', podeAceitarPelosFilhos: false, filhosPendentes: [] }
const gestor: SituacaoDoAceite = { papel: 'adulto', podeAceitarPelosFilhos: true, filhosPendentes: [{ userId: 'leo', nome: 'Léo' }] }
const filho: SituacaoDoAceite = { papel: 'filho', podeAceitarPelosFilhos: false, filhosPendentes: [] }

describe('AceiteDosTextos', () => {
  it('liga aos Termos e à Política', () => {
    render(<AceiteDosTextos situacao={adulto} acao={vi.fn()} />)
    expect(screen.getByRole('link', { name: 'Termos de Uso' }).getAttribute('href')).toBe('/termos')
    expect(screen.getByRole('link', { name: 'Política de Privacidade' }).getAttribute('href')).toBe('/privacidade')
  })
  it('sem marcar, não chama o servidor', () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<AceiteDosTextos situacao={adulto} acao={acao} />)
    fireEvent.click(screen.getByRole('button', { name: 'Aceitar e continuar' }))
    expect(screen.getByRole('alert').textContent).toContain('Marque')
    expect(acao).not.toHaveBeenCalled()
  })
  it('marcado, envia e segue para o Levia', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<AceiteDosTextos situacao={adulto} acao={acao} />)
    fireEvent.click(screen.getByRole('checkbox', { name: /Li e concordo/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Aceitar e continuar' }))
    await waitFor(() => expect(acao).toHaveBeenCalledWith({ aceito: true, pelosFilhos: false }))
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'))
  })
  it('adulto sem filhos pendentes, ou sem permissão, não vê a caixa dos filhos', () => {
    render(<AceiteDosTextos situacao={adulto} acao={vi.fn()} />)
    expect(screen.getAllByRole('checkbox')).toHaveLength(1)
  })
  it('responsável que gere a família aceita também pelos filhos pendentes', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<AceiteDosTextos situacao={gestor} acao={acao} />)
    fireEvent.click(screen.getByRole('checkbox', { name: /Li e concordo/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Sou responsável por Léo/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Aceitar e continuar' }))
    await waitFor(() => expect(acao).toHaveBeenCalledWith({ aceito: true, pelosFilhos: true }))
  })
  it('mostra a recusa do servidor e não sai da tela', async () => {
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'Não foi possível registrar agora.' }))
    render(<AceiteDosTextos situacao={adulto} acao={acao} />)
    fireEvent.click(screen.getByRole('checkbox', { name: /Li e concordo/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Aceitar e continuar' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível')
    expect(replace).not.toHaveBeenCalled()
  })
  it('filho: não tem caixa para marcar, só a explicação e o Sair', () => {
    render(<AceiteDosTextos situacao={filho} acao={vi.fn()} />)
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.getByText(/responsável precisa abrir o Levia/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sair' })).toBeTruthy()
  })
})
