import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ dividirLancamentoAcao: vi.fn(), abrirOcultacaoAcao: vi.fn(), ocultarLancamentoAcao: vi.fn(), mostrarLancamentoAcao: vi.fn(), desfazerDivisaoAcao: vi.fn(), lerDivisaoAcao: vi.fn(), corrigirCategoriaAcao: vi.fn(), contarSemelhantesAcao: vi.fn(), salvarNotaAcao: vi.fn() }))

import { EditorCategoria } from './EditorCategoria'
import { SeloOculta } from './SeloOculta'

const grupos = ['Mercado', 'Saúde']

describe('EditorCategoria: compra que a própria pessoa escondeu', () => {
  it('mostra o selo no topo e salva só esta compra, sem perguntar pelas iguais', async () => {
    const u = userEvent.setup()
    const corrigir = vi.fn(async () => ({ ok: true as const, afetadas: 1 }))
    const contar = vi.fn(async () => 9)
    render(<EditorCategoria transacao={{ id: 'tx-1', descricao: 'JOALHERIA AURORA', grupo: 'Mercado', ocultaAte: '2026-12-25' }} grupos={grupos} acoes={{ corrigir, contar, nota: vi.fn(async () => ({ ok: true as const })) }} />)
    await u.click(screen.getByRole('button', { name: /Mercado/ }))
    expect(screen.getByText('Oculta até 25/12')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Continuar' })).toBeNull()

    await u.click(screen.getByLabelText('Saúde'))
    await u.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(corrigir).toHaveBeenCalledWith({ transacaoId: 'tx-1', grupo: 'Saúde', trecho: null, sub: null })
    expect(contar).not.toHaveBeenCalled()
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(screen.queryByText('Compras com este nome')).toBeNull()
  })

  it('compra normal segue pedindo "Continuar" e sem selo', async () => {
    const u = userEvent.setup()
    render(<EditorCategoria transacao={{ id: 'tx-2', descricao: 'PADARIA', grupo: 'Mercado' }} grupos={grupos} acoes={{ corrigir: vi.fn(async () => ({ ok: true as const })), contar: vi.fn(async () => 2), nota: vi.fn(async () => ({ ok: true as const })) }} />)
    await u.click(screen.getByRole('button', { name: /Mercado/ }))
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(screen.queryByText(/Oculta até/)).toBeNull()
  })
})

describe('SeloOculta', () => {
  it('só aparece com data', () => {
    const { container, rerender } = render(<SeloOculta ate={null} />)
    expect(container.textContent).toBe('')
    rerender(<SeloOculta ate="2026-12-25" />)
    expect(container.textContent).toBe('Oculta até 25/12')
  })
})
