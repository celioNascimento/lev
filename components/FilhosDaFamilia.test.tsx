import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AcoesFilhos } from '@/hooks/useFilhos'
import { FilhosDaFamilia } from './FilhosDaFamilia'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/familia/acoes', () => ({ cadastrarFilhoAcao: vi.fn(), redefinirAcessoAcao: vi.fn(), salvarDataDoFilhoAcao: vi.fn(), salvarCasamentoAcao: vi.fn() }))
vi.mock('@/app/contas/acoes', () => ({ salvarMinhaDataAcao: vi.fn() }))

const leo = { userId: 'leo', nome: 'Léo', papel: 'filho' as const, podeGerir: false }
const acesso = { ok: true as const, nome: 'Léo', login: 'leo.k3x9@familia.lev.invalid', senha: 'AAAA-BBBB-CCCC' }

function acoes(): AcoesFilhos {
  return { cadastrar: vi.fn(async () => acesso), redefinir: vi.fn(async () => acesso) }
}

beforeEach(() => { refresh.mockClear(); window.confirm = vi.fn(() => true) })
afterEach(cleanup)

describe('FilhosDaFamilia', () => {
  it('cadastra e mostra o login e a senha provisória uma vez', async () => {
    const a = acoes()
    render(<FilhosDaFamilia filhos={[]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar um filho' }))
    fireEvent.change(screen.getByLabelText('Nome do filho'), { target: { value: 'Léo' } })
    fireEvent.click(screen.getByRole('checkbox', { name: /responsável por este filho/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }))
    await waitFor(() => expect(a.cadastrar).toHaveBeenCalledWith({ nome: 'Léo', aceiteResponsavel: true }))
    const status = await screen.findByRole('status')
    expect(status.textContent).toContain('leo.k3x9@familia.lev.invalid')
    expect(status.textContent).toContain('AAAA-BBBB-CCCC')
    expect(status.textContent).toContain('não aparece de novo')
  })
  it('sem a confirmação do responsável, não cadastra', () => {
    const a = acoes()
    render(<FilhosDaFamilia filhos={[]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar um filho' }))
    fireEvent.change(screen.getByLabelText('Nome do filho'), { target: { value: 'Léo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(screen.getByRole('alert').textContent).toContain('responsável')
    expect(a.cadastrar).not.toHaveBeenCalled()
  })
  it('redefine o acesso de um filho depois de confirmar', async () => {
    const a = acoes()
    render(<FilhosDaFamilia filhos={[leo]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Redefinir senha e 2º fator' }))
    await waitFor(() => expect(a.redefinir).toHaveBeenCalledWith('leo'))
    expect((await screen.findByRole('status')).textContent).toContain('redefinido')
  })
  it('não redefine se a pessoa desiste', () => {
    window.confirm = vi.fn(() => false)
    const a = acoes()
    render(<FilhosDaFamilia filhos={[leo]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Redefinir senha e 2º fator' }))
    expect(a.redefinir).not.toHaveBeenCalled()
  })
  it('mostra a recusa do servidor', async () => {
    const a = acoes()
    a.cadastrar = vi.fn(async () => ({ ok: false as const, erro: 'A família já tem filhos demais cadastrados.' }))
    render(<FilhosDaFamilia filhos={[]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar um filho' }))
    fireEvent.change(screen.getByLabelText('Nome do filho'), { target: { value: 'Léo' } })
    fireEvent.click(screen.getByRole('checkbox', { name: /responsável por este filho/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }))
    expect((await screen.findByRole('alert')).textContent).toContain('filhos demais')
  })
})
