import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MoverMesDoGasto } from './MoverMesDoGasto'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/app/contas/acoes', () => ({ escolherMesGastoAcao: vi.fn(), desfazerMesGastoAcao: vi.fn() }))

const ok = { ok: true as const }
const acoes = () => ({ escolher: vi.fn().mockResolvedValue(ok), desfazer: vi.fn().mockResolvedValue(ok) })
const linha = (extra = {}) => ({ id: 't1', descricao: 'Pix enviado | Agência', dia: '2026-12-06', mesGasto: null, ...extra })

describe('MoverMesDoGasto', () => {
  it('escolhe o mês e fecha a lista', async () => {
    const a = acoes()
    render(<MoverMesDoGasto linha={linha()} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: /Esse gasto é de outro mês/ }))
    fireEvent.click(screen.getByRole('button', { name: 'novembro de 2026' }))
    await waitFor(() => expect(a.escolher).toHaveBeenCalledWith({ transacaoId: 't1', mes: '2026-11' }))
    await waitFor(() => expect(screen.queryByText('Esse gasto é de qual mês?')).toBeNull())
  })
  it('não oferece o mês real do gasto', () => {
    render(<MoverMesDoGasto linha={linha()} acoes={acoes()} />)
    fireEvent.click(screen.getByRole('button', { name: /Esse gasto é de outro mês/ }))
    expect(screen.queryByRole('button', { name: 'dezembro de 2026' })).toBeNull()
  })
  it('quando já foi movido, mostra o mês e permite voltar ao mês real', async () => {
    const a = acoes()
    render(<MoverMesDoGasto linha={linha({ mesGasto: '2026-11' })} acoes={a} />)
    expect(screen.getByText(/Conta em novembro de 2026/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Voltar para o mês real/ }))
    await waitFor(() => expect(a.desfazer).toHaveBeenCalledWith({ transacaoId: 't1' }))
  })
  it('mostra o erro do servidor', async () => {
    const a = acoes()
    a.escolher.mockResolvedValue({ ok: false, erro: 'Esse lançamento está dividido em categorias.' })
    render(<MoverMesDoGasto linha={linha()} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: /Esse gasto é de outro mês/ }))
    fireEvent.click(screen.getByRole('button', { name: 'novembro de 2026' }))
    expect((await screen.findByRole('alert')).textContent).toContain('dividido')
  })
})
