import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PluggyConnectProps } from 'react-pluggy-connect'
import { ConectarBanco } from './ConectarBanco'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ pedirTokenConexaoAcao: vi.fn(), guardarConexaoAcao: vi.fn() }))

afterEach(() => { cleanup(); refresh.mockClear() })

// Widget falso: avisa as props que recebeu, para o teste simular o que o Pluggy faria.
const aoRenderizar = vi.fn<(p: PluggyConnectProps) => void>()
function WidgetFalso(p: PluggyConnectProps) {
  aoRenderizar(p)
  return <div data-testid="widget" />
}
const props = () => aoRenderizar.mock.lastCall![0]

function montar(o: { token?: { ok: true; token: string } | { ok: false; erro: string }; guardar?: { ok: true } | { ok: false; erro: string } } = {}) {
  aoRenderizar.mockClear()
  const acoes = {
    pedirToken: vi.fn(async () => o.token ?? { ok: true as const, token: 'token-curto' }),
    guardar: vi.fn(async () => o.guardar ?? { ok: true as const }),
  }
  render(<ConectarBanco acoes={acoes} Widget={WidgetFalso} />)
  return acoes
}

describe('ConectarBanco', () => {
  it('ao tocar, pede o token e abre o widget só com o Meu Pluggy, sem sandbox', async () => {
    const acoes = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Conectar banco' }))
    expect(await screen.findByTestId('widget')).toBeTruthy()
    expect(acoes.pedirToken).toHaveBeenCalledTimes(1)
    expect(props().connectToken).toBe('token-curto')
    expect(props().connectorIds).toEqual([200])
    expect(props().includeSandbox).toBe(false)
  })

  it('não abre o widget sem token e mostra o erro', async () => {
    montar({ token: { ok: false, erro: 'Entre de novo.' } })
    await userEvent.click(screen.getByRole('button', { name: 'Conectar banco' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Entre de novo.')
    expect(screen.queryByTestId('widget')).toBeNull()
  })

  it('quando o widget conclui, fecha, guarda o id, avisa e recarrega os dados', async () => {
    const acoes = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Conectar banco' }))
    await screen.findByTestId('widget')
    props().onSuccess!({ item: { id: 'e062ab2b-9006-45e8-b689-defabba53647' } as never })
    expect((await screen.findByRole('status')).textContent).toContain('Banco conectado')
    expect(acoes.guardar).toHaveBeenCalledWith({ itemId: 'e062ab2b-9006-45e8-b689-defabba53647' })
    expect(screen.queryByTestId('widget')).toBeNull()
    expect(refresh).toHaveBeenCalled()
  })

  it('se o servidor recusar guardar, mostra o erro e deixa tentar de novo', async () => {
    montar({ guardar: { ok: false, erro: 'O Lev só conecta bancos pelo Meu Pluggy.' } })
    await userEvent.click(screen.getByRole('button', { name: 'Conectar banco' }))
    await screen.findByTestId('widget')
    props().onSuccess!({ item: { id: 'e062ab2b-9006-45e8-b689-defabba53647' } as never })
    expect((await screen.findByRole('alert')).textContent).toContain('só conecta bancos pelo Meu Pluggy')
    expect((screen.getByRole('button', { name: 'Conectar banco' }) as HTMLButtonElement).disabled).toBe(false)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('fechar o widget sem terminar volta ao começo, sem guardar nada', async () => {
    const acoes = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Conectar banco' }))
    await screen.findByTestId('widget')
    props().onClose!()
    await waitFor(() => expect(screen.queryByTestId('widget')).toBeNull())
    expect(acoes.guardar).not.toHaveBeenCalled()
    expect((screen.getByRole('button', { name: 'Conectar banco' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('erro do widget por endereço não liberado explica o que fazer', async () => {
    montar()
    await userEvent.click(screen.getByRole('button', { name: 'Conectar banco' }))
    await screen.findByTestId('widget')
    props().onError!({ message: 'x', code: 'CONNECT_EMBED_ORIGIN_NOT_ALLOWED' })
    expect((await screen.findByRole('alert')).textContent).toContain('painel do Pluggy')
  })

  it('o botão fica desligado enquanto o widget está aberto (sem pedir dois tokens)', async () => {
    const acoes = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Conectar banco' }))
    await screen.findByTestId('widget')
    expect((screen.getByRole('button', { name: 'Conectar banco' }) as HTMLButtonElement).disabled).toBe(true)
    expect(acoes.pedirToken).toHaveBeenCalledTimes(1)
  })
})
