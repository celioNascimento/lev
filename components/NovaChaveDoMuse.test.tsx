import { NovaChaveDoMuse } from './NovaChaveDoMuse'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AcoesDasChaves } from '@/hooks/useChavesDoMuse'

const refresh = vi.fn()
const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh, push }) }))
vi.mock('@/app/seguranca/muse/acoes', () => ({ criarChaveAcao: vi.fn(), revogarChaveAcao: vi.fn() }))

const CHAVE = 'lev_muse_ABCDEFghijklmnopqrstuvwxyz0123456789_-ABCDE'
const acoes = (criar: unknown = { ok: true, chave: CHAVE, item: {} }, revogar: unknown = { ok: true }) => ({ criar: vi.fn(async () => criar), revogar: vi.fn(async () => revogar) }) as unknown as AcoesDasChaves & { criar: ReturnType<typeof vi.fn>; revogar: ReturnType<typeof vi.fn> }

beforeEach(() => {
  refresh.mockReset()
  push.mockReset()
})

describe('NovaChaveDoMuse', () => {
  it('o botão de gerar só liga com nome e fica desligado no limite de 2 ativas', () => {
    const { rerender } = render(<NovaChaveDoMuse ativas={0} acoes={acoes()} />)
    const gerar = screen.getByRole('button', { name: 'Gerar chave' }) as HTMLButtonElement
    expect(gerar.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Nome da chave'), { target: { value: 'Teste' } })
    expect(gerar.disabled).toBe(false)
    rerender(<NovaChaveDoMuse ativas={2} acoes={acoes()} />)
    expect((screen.getByRole('button', { name: 'Gerar chave' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByRole('link', { name: 'Minhas chaves' }).getAttribute('href')).toBe('/seguranca/muse/chaves')
  })
  it('gerar mostra a chave uma vez; "Já guardei" apaga da tela e leva às chaves', async () => {
    const a = acoes()
    render(<NovaChaveDoMuse ativas={0} acoes={a} />)
    fireEvent.change(screen.getByLabelText('Nome da chave'), { target: { value: 'Muse' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gerar chave' }))
    await waitFor(() => expect(screen.getByTestId('chave-nova').textContent).toBe(CHAVE))
    expect(a.criar).toHaveBeenCalledWith('Muse', 'leitura')
    expect(refresh).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Já guardei a chave' }))
    expect(screen.queryByTestId('chave-nova')).toBeNull()
    expect(document.body.textContent).not.toContain(CHAVE)
    expect(push).toHaveBeenCalledWith('/seguranca/muse/chaves')
  })
  it('o escopo começa em "só leitura"; "leitura e agenda" vai para a ação', async () => {
    const a = acoes()
    render(<NovaChaveDoMuse ativas={0} acoes={a} />)
    expect((screen.getByRole('radio', { name: /Só leitura/ }) as HTMLInputElement).checked).toBe(true)
    fireEvent.click(screen.getByRole('radio', { name: /Leitura e agenda/ }))
    fireEvent.change(screen.getByLabelText('Nome da chave'), { target: { value: 'Muse' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gerar chave' }))
    await waitFor(() => expect(a.criar).toHaveBeenCalledWith('Muse', 'agenda'))
  })
  it('copiar usa a área de transferência', async () => {
    const escrever = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: escrever }, configurable: true })
    render(<NovaChaveDoMuse ativas={0} acoes={acoes()} />)
    fireEvent.change(screen.getByLabelText('Nome da chave'), { target: { value: 'Muse' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gerar chave' }))
    await screen.findByTestId('chave-nova')
    fireEvent.click(screen.getByRole('button', { name: 'Copiar chave' }))
    await waitFor(() => expect(escrever).toHaveBeenCalledWith(CHAVE))
    expect(await screen.findByRole('button', { name: 'Copiada' })).toBeTruthy()
  })
  it('erro ao gerar aparece e nenhuma chave é mostrada', async () => {
    render(<NovaChaveDoMuse ativas={0} acoes={acoes({ ok: false, erro: 'Você já tem 2 chaves do Muse ativas. Revogue uma antes de criar outra.' })} />)
    fireEvent.change(screen.getByLabelText('Nome da chave'), { target: { value: 'Muse' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gerar chave' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/2 chaves/)
    expect(screen.queryByTestId('chave-nova')).toBeNull()
  })
})
