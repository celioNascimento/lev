import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AcoesAlteracao } from '@/hooks/usePedirAlteracao'
import { PedirAlteracao } from './PedirAlteracao'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/quadro/acoes', () => ({ pedirAlteracaoAcao: vi.fn() }))

afterEach(cleanup)

const acoes = (r: { ok: true } | { ok: false; erro: string } = { ok: true }): AcoesAlteracao => ({ pedir: vi.fn(async () => r) as AcoesAlteracao['pedir'] })
const montar = (a: AcoesAlteracao) => render(<PedirAlteracao compromissoId="c1" titulo="Dentista" dia="2026-12-18" horaInicio="09:00" local="Clínica" acoes={a} />)

describe('PedirAlteracao', () => {
  it('começa só com o botão; abre o formulário já com o dia, a hora e o local de hoje', () => {
    montar(acoes())
    expect(screen.queryByRole('form')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Pedir alteração' }))
    expect((screen.getByLabelText('Novo dia') as HTMLInputElement).value).toBe('2026-12-18')
    expect((screen.getByLabelText('Hora (opcional)') as HTMLInputElement).value).toBe('09:00')
    expect((screen.getByLabelText('Onde (opcional)') as HTMLInputElement).value).toBe('Clínica')
    expect(screen.getByText(/só muda se os seus pais concordarem/)).toBeTruthy()
  })

  it('mudar: envia o novo dia, hora, local e recado', async () => {
    const a = acoes()
    montar(a)
    fireEvent.click(screen.getByRole('button', { name: 'Pedir alteração' }))
    fireEvent.change(screen.getByLabelText('Novo dia'), { target: { value: '2026-12-22' } })
    fireEvent.change(screen.getByLabelText('Hora (opcional)'), { target: { value: '14:30' } })
    fireEvent.change(screen.getByLabelText('Recado para os seus pais (opcional)'), { target: { value: 'Tenho prova' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }))
    await waitFor(() => expect(a.pedir).toHaveBeenCalledWith({ tipo: 'mudar', compromissoId: 'c1', dia: '2026-12-22', horaInicio: '14:30', local: 'Clínica', recado: 'Tenho prova' }))
    expect((await screen.findByRole('status')).textContent).toContain('Pedido enviado')
    expect(screen.queryByLabelText('Novo dia')).toBeNull()
  })

  it('cancelar: esconde os campos de mudança e envia só o dia da ocorrência', async () => {
    const a = acoes()
    montar(a)
    fireEvent.click(screen.getByRole('button', { name: 'Pedir alteração' }))
    fireEvent.click(screen.getByLabelText('Cancelar', { selector: 'input' }))
    expect(screen.queryByLabelText('Novo dia')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }))
    await waitFor(() => expect(a.pedir).toHaveBeenCalledWith({ tipo: 'cancelar', compromissoId: 'c1', dia: '2026-12-18', recado: '' }))
  })

  it('mostra a recusa do servidor e mantém o formulário aberto', async () => {
    const a = acoes({ ok: false, erro: 'Você já pediu algo sobre esse compromisso. Espere os seus pais responderem.' })
    montar(a)
    fireEvent.click(screen.getByRole('button', { name: 'Pedir alteração' }))
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Você já pediu algo')
    expect(screen.getByLabelText('Novo dia')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('Cancelar (botão) fecha sem enviar', () => {
    const a = acoes()
    montar(a)
    fireEvent.click(screen.getByRole('button', { name: 'Pedir alteração' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByLabelText('Novo dia')).toBeNull()
    expect(a.pedir).not.toHaveBeenCalled()
  })
})
