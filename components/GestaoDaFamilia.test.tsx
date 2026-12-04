import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AcoesGestao } from '@/hooks/useGestaoFamilia'
import type { MembroGestao } from '@/lib/familia/gestao'
import { GestaoDaFamilia } from './GestaoDaFamilia'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/familia/acoes', () => ({ removerPessoaAcao: vi.fn(), passarParaAdultoAcao: vi.fn(), definirPermissaoAcao: vi.fn() }))

const MEMBROS: MembroGestao[] = [
  { userId: 'ana', nome: 'Ana', papel: 'adulto', podeGerir: true },
  { userId: 'caio', nome: 'Caio', papel: 'adulto', podeGerir: false },
  { userId: 'leo', nome: 'Léo', papel: 'filho', podeGerir: false },
  { userId: 'tab', nome: 'Sala', papel: 'quadro', podeGerir: false },
]

function acoes(): AcoesGestao {
  const ok = async () => ({ ok: true as const })
  return { remover: vi.fn(ok), passarParaAdulto: vi.fn(ok), definirPermissao: vi.fn(ok) }
}

beforeEach(() => {
  refresh.mockClear()
  window.confirm = vi.fn(() => true)
})
afterEach(cleanup)

describe('GestaoDaFamilia', () => {
  it('mostra os grupos e não oferece ações sobre si mesma', () => {
    render(<GestaoDaFamilia membros={MEMBROS} registro={[]} eu="ana" acoes={acoes()} />)
    expect(screen.getByText('Ana (você)')).toBeTruthy()
    // Tablet não aparece aqui: tem a própria seção (parear e desligar).
    expect(screen.queryByText('Sala')).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Tirar da família' }).length).toBe(2)
  })
  it('dá a permissão a um adulto', async () => {
    const a = acoes()
    render(<GestaoDaFamilia membros={MEMBROS} registro={[]} eu="ana" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Dar permissão de gerir' }))
    await waitFor(() => expect(a.definirPermissao).toHaveBeenCalledWith({ alvoId: 'caio', valor: true }))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
  })
  it('passa o filho a adulto e tira uma pessoa', async () => {
    const a = acoes()
    render(<GestaoDaFamilia membros={MEMBROS} registro={[]} eu="ana" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Passar a adulto' }))
    await waitFor(() => expect(a.passarParaAdulto).toHaveBeenCalledWith('leo'))
    fireEvent.click(screen.getAllByRole('button', { name: 'Tirar da família' })[1])
    await waitFor(() => expect(a.remover).toHaveBeenCalledWith('leo'))
  })
  it('não age se a pessoa desiste na confirmação', () => {
    window.confirm = vi.fn(() => false)
    const a = acoes()
    render(<GestaoDaFamilia membros={MEMBROS} registro={[]} eu="ana" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Passar a adulto' }))
    expect(a.passarParaAdulto).not.toHaveBeenCalled()
  })
  it('não deixa tirar o único autorizado e mostra a recusa do servidor', async () => {
    const a = acoes()
    a.definirPermissao = vi.fn(async () => ({ ok: false as const, erro: 'A família precisa de pelo menos um adulto autorizado.' }))
    render(<GestaoDaFamilia membros={MEMBROS} registro={[]} eu="caio" acoes={a} />)
    // Ana é a única autorizada: Caio não vê "Tirar da família" nela nem nele mesmo (só em Léo; o tablet tem a própria seção).
    expect(screen.getAllByRole('button', { name: 'Tirar da família' }).length).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'Tirar permissão de gerir' }))
    expect((await screen.findByRole('alert')).textContent).toContain('pelo menos um adulto autorizado')
  })
  it('escreve o registro com o nome de quem fez', () => {
    const registro = [{ id: '1', atorId: 'ana', alvoNome: 'Léo', acao: 'mudou_papel', detalhe: null, criadoEm: '2026-12-04T12:00:00Z' }]
    render(<GestaoDaFamilia membros={MEMBROS} registro={registro} eu="ana" acoes={acoes()} />)
    expect(screen.getByText('Ana passou a adulto Léo')).toBeTruthy()
  })
})
