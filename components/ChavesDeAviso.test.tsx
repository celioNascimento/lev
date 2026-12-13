import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ChavesDeAviso } from './ChavesDeAviso'

const TODAS = ['contas', 'compromissos', 'casa', 'resumo'] as const
const ligadas = { contas: true, compromissos: true, casa: true, cartao: true, resumo: true, valores: true }

describe('ChavesDeAviso', () => {
  it('mostra uma chave por opção, refletindo o que está guardado', () => {
    render(<ChavesDeAviso inicial={{ contas: true, compromissos: false, casa: true, cartao: true, resumo: true, valores: true }} chaves={[...TODAS]} salvar={vi.fn()} />)
    expect(screen.getByRole('switch', { name: 'Aviso: Contas a pagar' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('switch', { name: 'Aviso: Compromissos' }).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('switch', { name: 'Aviso: Resumo da manhã' }).getAttribute('aria-checked')).toBe('true')
  })

  it('filho: só as chaves que o papel permite (sem "Contas a pagar")', () => {
    render(<ChavesDeAviso inicial={ligadas} chaves={['compromissos', 'resumo']} salvar={vi.fn()} />)
    expect(screen.queryByRole('switch', { name: 'Aviso: Contas a pagar' })).toBeNull()
    expect(screen.getAllByRole('switch')).toHaveLength(2)
  })

  it('sem nenhuma chave (tablet), não mostra nada', () => {
    const { container } = render(<ChavesDeAviso inicial={ligadas} chaves={[]} salvar={vi.fn()} />)
    expect(container.innerHTML).toBe('')
  })

  it('o toque grava na hora a chave e o novo valor', async () => {
    const salvar = vi.fn(async () => ({ ok: true as const }))
    render(<ChavesDeAviso inicial={ligadas} chaves={[...TODAS]} salvar={salvar} />)
    await userEvent.click(screen.getByRole('switch', { name: 'Aviso: Compromissos' }))
    expect(salvar).toHaveBeenCalledWith({ chave: 'compromissos', valor: false })
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Aviso: Compromissos' }).getAttribute('aria-checked')).toBe('false'))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('religar manda valor verdadeiro', async () => {
    const salvar = vi.fn(async () => ({ ok: true as const }))
    render(<ChavesDeAviso inicial={{ contas: false, compromissos: true, casa: true, cartao: true, resumo: true, valores: true }} chaves={[...TODAS]} salvar={salvar} />)
    await userEvent.click(screen.getByRole('switch', { name: 'Aviso: Contas a pagar' }))
    expect(salvar).toHaveBeenCalledWith({ chave: 'contas', valor: true })
  })

  it('o servidor recusou: a chave volta ao que era e mostra o motivo', async () => {
    const salvar = vi.fn(async () => ({ ok: false as const, erro: 'Não consegui salvar agora. Tente de novo em instantes.' }))
    render(<ChavesDeAviso inicial={ligadas} chaves={[...TODAS]} salvar={salvar} />)
    await userEvent.click(screen.getByRole('switch', { name: 'Aviso: Resumo da manhã' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Não consegui salvar')
    expect(screen.getByRole('switch', { name: 'Aviso: Resumo da manhã' }).getAttribute('aria-checked')).toBe('true')
  })

  it('falha de rede (a ação lança erro): volta ao que era e mostra um aviso', async () => {
    const salvar = vi.fn(async () => { throw new Error('rede') })
    render(<ChavesDeAviso inicial={ligadas} chaves={[...TODAS]} salvar={salvar} />)
    await userEvent.click(screen.getByRole('switch', { name: 'Aviso: Contas a pagar' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('switch', { name: 'Aviso: Contas a pagar' }).getAttribute('aria-checked')).toBe('true')
  })

  it('enquanto grava, as chaves ficam travadas (sem toques duplos)', async () => {
    let liberar: () => void = () => undefined
    const salvar = vi.fn(() => new Promise<{ ok: true }>((r) => { liberar = () => r({ ok: true }) }))
    render(<ChavesDeAviso inicial={ligadas} chaves={[...TODAS]} salvar={salvar} />)
    await userEvent.click(screen.getByRole('switch', { name: 'Aviso: Compromissos' }))
    expect((screen.getByRole('switch', { name: 'Aviso: Resumo da manhã' }) as HTMLButtonElement).disabled).toBe(true)
    liberar()
    await waitFor(() => expect((screen.getByRole('switch', { name: 'Aviso: Resumo da manhã' }) as HTMLButtonElement).disabled).toBe(false))
    expect(salvar).toHaveBeenCalledTimes(1)
  })
})
