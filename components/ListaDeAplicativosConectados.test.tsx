import { ListaDeAplicativosConectados } from './ListaDeAplicativosConectados'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AcoesDasConexoes } from '@/hooks/useAplicativosConectados'
import type { ConexaoNaLista } from '@/services/conexoes-mcp'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/seguranca/conexoes/acoes', () => ({ desligarConexaoAcao: vi.fn() }))

const acoes = (r: unknown = { ok: true }) => ({ desligar: vi.fn(async () => r) }) as unknown as AcoesDasConexoes & { desligar: ReturnType<typeof vi.fn> }
const conexao = (extra: Partial<ConexaoNaLista> = {}): ConexaoNaLista => ({ id: 'c1', cliente: 'Claude', host: 'claude.ai', permissao: 'leitura', criadaEm: '2026-12-28T13:00:00Z', ultimoUsoEm: null, ...extra })

beforeEach(() => refresh.mockReset())

describe('ListaDeAplicativosConectados', () => {
  it('sem conexões, diz isso', () => {
    render(<ListaDeAplicativosConectados conexoes={[]} acoes={acoes()} />)
    expect(screen.getByText('Nenhum aplicativo conectado.')).toBeTruthy()
  })
  it('mostra nome, permissão, endereço e uso', () => {
    render(<ListaDeAplicativosConectados conexoes={[conexao({ permissao: 'leitura_e_escrita' })]} acoes={acoes()} />)
    expect(screen.getByText('Claude')).toBeTruthy()
    expect(screen.getByText('Leitura e escrita')).toBeTruthy()
    expect(screen.getByText(/Volta para claude.ai/)).toBeTruthy()
    expect(screen.getByText(/ainda não usado/)).toBeTruthy()
  })
  it('desligar pede confirmação; só o "Sim, desligar" desliga', async () => {
    const a = acoes()
    render(<ListaDeAplicativosConectados conexoes={[conexao()]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Desligar Claude' }))
    expect(a.desligar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Sim, desligar' }))
    await waitFor(() => expect(a.desligar).toHaveBeenCalledWith('c1'))
    expect(refresh).toHaveBeenCalled()
  })
  it('cancelar não desliga; erro aparece', async () => {
    const a = acoes({ ok: false, erro: 'Não foi possível concluir agora. Tente de novo em instantes.' })
    render(<ListaDeAplicativosConectados conexoes={[conexao()]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Desligar Claude' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(a.desligar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Desligar Claude' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sim, desligar' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(refresh).not.toHaveBeenCalled()
  })
})
