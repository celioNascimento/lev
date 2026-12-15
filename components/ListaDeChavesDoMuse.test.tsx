import { ListaDeChavesDoMuse } from './ListaDeChavesDoMuse'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AcoesDasChaves } from '@/hooks/useChavesDoMuse'
import type { ChaveNaLista } from '@/services/chaves-muse'

const refresh = vi.fn()
const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh, push }) }))
vi.mock('@/app/seguranca/muse/acoes', () => ({ criarChaveAcao: vi.fn(), revogarChaveAcao: vi.fn() }))

const CHAVE = 'lev_muse_ABCDEFghijklmnopqrstuvwxyz0123456789_-ABCDE'
const acoes = (criar: unknown = { ok: true, chave: CHAVE, item: {} }, revogar: unknown = { ok: true }) => ({ criar: vi.fn(async () => criar), revogar: vi.fn(async () => revogar) }) as unknown as AcoesDasChaves & { criar: ReturnType<typeof vi.fn>; revogar: ReturnType<typeof vi.fn> }
const chave = (extra: Partial<ChaveNaLista> = {}): ChaveNaLista => ({ id: 'k1', nome: 'Muse do Célio', prefixo: 'lev_muse_a1B2c3', escopo: 'leitura', criadaEm: '2026-12-12T15:00:00Z', expiraEm: '2027-01-11T15:00:00Z', ultimoUsoEm: null, estado: 'ativa', ...extra })

beforeEach(() => {
  refresh.mockReset()
  push.mockReset()
})

describe('ListaDeChavesDoMuse', () => {
  it('sem chaves, diz isso e oferece gerar uma', () => {
    render(<ListaDeChavesDoMuse chaves={[]} acoes={acoes()} />)
    expect(screen.getByText('Nenhuma chave ainda.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Gerar nova chave' }).getAttribute('href')).toBe('/seguranca/muse/nova-chave')
  })
  it('mostra nome, estado e validade; o detalhe traz prefixo, escopo e uso, nunca a chave inteira', () => {
    render(<ListaDeChavesDoMuse chaves={[chave()]} acoes={acoes()} />)
    expect(screen.getByText(/Muse do Célio · Ativa/)).toBeTruthy()
    expect(screen.getAllByText(/vale até/).length).toBeGreaterThan(0)
    expect(screen.getByText('lev_muse_a1B2c3… · Só leitura')).toBeTruthy()
    expect(screen.getByText(/nunca usada/)).toBeTruthy()
    expect(screen.queryByTestId('chave-nova')).toBeNull()
  })
  it('mostra o escopo "Leitura e agenda"', () => {
    render(<ListaDeChavesDoMuse chaves={[chave({ escopo: 'agenda', prefixo: 'lev_muse_zzzzzz' })]} acoes={acoes()} />)
    expect(screen.getByText('lev_muse_zzzzzz… · Leitura e agenda')).toBeTruthy()
  })
  it('no limite de 2 ativas não oferece gerar outra', () => {
    render(<ListaDeChavesDoMuse chaves={[chave({ id: 'a' }), chave({ id: 'b' })]} acoes={acoes()} />)
    expect(screen.queryByRole('link', { name: 'Gerar nova chave' })).toBeNull()
  })
  it('revogar pede confirmação antes; só o "Sim, revogar" revoga', async () => {
    const a = acoes()
    render(<ListaDeChavesDoMuse chaves={[chave()]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Revogar Muse do Célio' }))
    expect(a.revogar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Sim, revogar' }))
    await waitFor(() => expect(a.revogar).toHaveBeenCalledWith('k1'))
    expect(refresh).toHaveBeenCalled()
  })
  it('cancelar não revoga; chave expirada ou revogada não tem botão', () => {
    const a = acoes()
    render(<ListaDeChavesDoMuse chaves={[chave(), chave({ id: 'k2', nome: 'Velha', estado: 'expirada' }), chave({ id: 'k3', nome: 'Cortada', estado: 'revogada' })]} acoes={a} />)
    expect(screen.getAllByRole('button', { name: /^Revogar / })).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Revogar Muse do Célio' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(a.revogar).not.toHaveBeenCalled()
    expect(screen.getByText(/Velha · Expirada/)).toBeTruthy()
    expect(screen.getByText(/expirou em/)).toBeTruthy()
    expect(screen.getByText(/Cortada · Revogada/)).toBeTruthy()
  })
})
