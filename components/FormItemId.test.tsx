import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FormItemId } from './FormItemId'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ guardarItemIdAcao: vi.fn() }))

afterEach(() => { cleanup(); refresh.mockClear() })

const campo = () => screen.getByLabelText('Já tem o Item ID?') as HTMLInputElement
const marcar = () => fireEvent.click(screen.getByRole('checkbox', { name: /Autorizo o Levia/ }))
const guardar = () => fireEvent.click(screen.getByRole('button', { name: /Guardar/ }))

describe('FormItemId', () => {
  it('guarda o id colado, limpa o campo, avisa e recarrega a tela', async () => {
    const acao = vi.fn(async () => ({ ok: true as const }))
    render(<FormItemId acao={acao} />)
    fireEvent.change(campo(), { target: { value: 'e062ab2b-9006-45e8-b689-defabba53647' } })
    marcar()
    guardar()
    await waitFor(() => expect(acao).toHaveBeenCalledWith({ itemId: 'e062ab2b-9006-45e8-b689-defabba53647', aceite: true }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/você pode fechar a tela/))
    expect(campo().value).toBe('')
    expect(refresh).toHaveBeenCalled()
  })

  it('campo vazio: avisa sem chamar o servidor', () => {
    const acao = vi.fn()
    render(<FormItemId acao={acao} />)
    marcar()
    guardar()
    expect(screen.getByRole('alert').textContent).toMatch(/Cole o Item ID/)
    expect(acao).not.toHaveBeenCalled()
  })

  it('erro do servidor aparece e o texto digitado fica para corrigir', async () => {
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'Não encontrei esse Item ID no Pluggy. Confira se copiou inteiro.' }))
    render(<FormItemId acao={acao} />)
    fireEvent.change(campo(), { target: { value: 'e062ab2b-9006-45e8-b689-defabba53647' } })
    marcar()
    guardar()
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Não encontrei/))
    expect(campo().value).toBe('e062ab2b-9006-45e8-b689-defabba53647')
    expect(refresh).not.toHaveBeenCalled()
  })

  it('falha inesperada vira mensagem simples e o botão volta', async () => {
    const acao = vi.fn(async () => { throw new Error('boom') })
    render(<FormItemId acao={acao} />)
    fireEvent.change(campo(), { target: { value: 'e062ab2b-9006-45e8-b689-defabba53647' } })
    marcar()
    guardar()
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Tente de novo/))
    expect((screen.getByRole('button', { name: 'Guardar' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('sem marcar a autorização do Open Finance, não chama o servidor', () => {
    const acao = vi.fn()
    render(<FormItemId acao={acao} />)
    fireEvent.change(campo(), { target: { value: 'e062ab2b-9006-45e8-b689-defabba53647' } })
    guardar()
    expect(screen.getByRole('alert').textContent).toMatch(/autoriza/)
    expect(acao).not.toHaveBeenCalled()
  })
})
