import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ salvarMeuNomeAcao: vi.fn() }))

import { FormNome } from './FormNome'
import { PainelMeuNome } from './PainelMeuNome'
import { PedirNome } from './PedirNome'

describe('FormNome', () => {
  it('salva o nome limpo, atualiza a tela e avisa', async () => {
    const u = userEvent.setup()
    const acao = vi.fn(async () => ({ ok: true as const }))
    const aoSalvar = vi.fn()
    render(<FormNome nomeAtual={null} rotuloBotao="Continuar" acao={acao} aoSalvar={aoSalvar} />)
    await u.type(screen.getByLabelText('Como você quer ser chamado(a)?'), '  Célio  ')
    await u.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => expect(acao).toHaveBeenCalledWith({ nome: 'Célio' }))
    expect(refresh).toHaveBeenCalled()
    expect(aoSalvar).toHaveBeenCalled()
  })

  it('o botão fica desligado enquanto o nome está vazio', () => {
    render(<FormNome nomeAtual={null} acao={vi.fn()} />)
    expect((screen.getByRole('button', { name: 'Salvar' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('já com nome, só liga o botão quando o nome muda', async () => {
    const u = userEvent.setup()
    render(<FormNome nomeAtual="Célio" acao={vi.fn()} />)
    const botao = screen.getByRole('button', { name: 'Salvar' }) as HTMLButtonElement
    expect(botao.disabled).toBe(true)
    await u.type(screen.getByLabelText('Como você quer ser chamado(a)?'), 'X')
    expect(botao.disabled).toBe(false)
  })

  it('mostra o aviso de erro da ação e não atualiza a tela', async () => {
    const u = userEvent.setup()
    refresh.mockClear()
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'Não foi possível salvar agora.' }))
    render(<FormNome nomeAtual={null} acao={acao} />)
    await u.type(screen.getByLabelText('Como você quer ser chamado(a)?'), 'Ana')
    await u.click(screen.getByRole('button', { name: 'Salvar' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Não foi possível salvar agora.')
    expect(refresh).not.toHaveBeenCalled()
  })

  it('falha inesperada da ação também vira aviso, sem detalhe técnico', async () => {
    const u = userEvent.setup()
    const acao = vi.fn(async () => { throw new Error('rede caiu') })
    render(<FormNome nomeAtual={null} acao={acao} />)
    await u.type(screen.getByLabelText('Como você quer ser chamado(a)?'), 'Ana')
    await u.click(screen.getByRole('button', { name: 'Salvar' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Não foi possível salvar agora. Tente de novo em instantes.')
  })
})

describe('PedirNome (primeiro acesso)', () => {
  it('cobre a tela e não tem como fechar: sem Fechar, sem sair com Esc nem pelo fundo', async () => {
    const u = userEvent.setup()
    const { container } = render(<PedirNome />)
    const dialogo = screen.getByRole('dialog')
    expect(dialogo.getAttribute('aria-modal')).toBe('true')
    expect(screen.queryByRole('button', { name: /fechar|agora não|pular/i })).toBeNull()
    await u.keyboard('{Escape}')
    await u.click(container.firstElementChild as HTMLElement)
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeTruthy()
  })
})

describe('PainelMeuNome (Configurações)', () => {
  it('mostra o nome atual e volta para as Configurações', () => {
    render(<PainelMeuNome nome="Giselle" />)
    expect((screen.getByLabelText('Como você quer ser chamado(a)?') as HTMLInputElement).value).toBe('Giselle')
    expect(screen.getByRole('link', { name: /Configurações/ }).getAttribute('href')).toBe('/contas/configuracoes')
  })
})
