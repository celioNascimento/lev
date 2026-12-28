import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PedidosDoMuse } from './PedidosDoMuse'
import type { AcoesDosPedidos } from '@/hooks/usePedidosDoMuse'
import type { PedidoNaTela } from '@/lib/muse/pedidos-dono'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/seguranca/muse/pedidos-acoes', () => ({ confirmarPedidoAcao: vi.fn(), recusarPedidoAcao: vi.fn() }))

const acoes = (confirmar: unknown = { ok: true }, recusar: unknown = { ok: true }) => ({ confirmar: vi.fn(async () => confirmar), recusar: vi.fn(async () => recusar) }) as unknown as AcoesDosPedidos & { confirmar: ReturnType<typeof vi.fn>; recusar: ReturnType<typeof vi.fn> }
const pedido = (o: Partial<PedidoNaTela> = {}): PedidoNaTela => ({
  id: 'p1', acao: 'criar', rotulo: 'Criar compromisso', titulo: 'Dentista', quando: 'Sex 18/12 · 14:00 às 15:00', local: 'Clínica Centro', validade: 'Vence em 23 h',
  aviso: 'Todos da família, inclusive os filhos, vão ver este compromisso na agenda.', podeConfirmar: true, ...o,
})

beforeEach(() => refresh.mockReset())

describe('PedidosDoMuse — gasto', () => {
  const gasto = (o: Partial<PedidoNaTela> = {}) => pedido({ id: 'g1', acao: 'gasto', rotulo: 'Lançar gasto', titulo: 'Pipoca no cinema', quando: 'Sex 11/12', local: null, detalhe: 'R$ 42,90 · Lazer › Cinema', aviso: 'Entra como gasto manual da família, em dinheiro ou débito.', alerta: null, ...o })
  it('mostra descrição, valor e categoria e confirma como os outros', async () => {
    const a = acoes()
    render(<PedidosDoMuse pedidos={[gasto()]} acoes={a} />)
    expect(screen.getByText('Pipoca no cinema')).toBeTruthy()
    expect(screen.getByText('R$ 42,90 · Lazer › Cinema')).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar: Pipoca no cinema' }))
    await waitFor(() => expect(a.confirmar).toHaveBeenCalledWith('g1'))
  })
  it('destaca o alerta de gasto parecido sem esconder o botão Confirmar', () => {
    render(<PedidosDoMuse pedidos={[gasto({ alerta: 'Parece já lançado: há um gasto de mesmo valor em data próxima. Confira antes de confirmar.' })]} acoes={acoes()} />)
    expect(screen.getByRole('status').textContent).toMatch(/Parece já lançado/)
    expect(screen.getByRole('button', { name: 'Confirmar: Pipoca no cinema' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Recusar: Pipoca no cinema' })).toBeTruthy()
  })
})

describe('PedidosDoMuse — conta', () => {
  it('mostra valor e categoria do pedido de conta e confirma como os outros', async () => {
    const a = acoes()
    render(<PedidosDoMuse pedidos={[pedido({ id: 'c1', acao: 'conta', rotulo: 'Criar conta a pagar', titulo: 'Ingresso cinema', quando: 'Vence Sex 18/12', local: null, detalhe: 'R$ 80,00 · Lazer › Cinema', aviso: 'Entra nas contas a pagar da família como conta avulsa.' })]} acoes={a} />)
    expect(screen.getByText('Ingresso cinema')).toBeTruthy()
    expect(screen.getByText('R$ 80,00 · Lazer › Cinema')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar: Ingresso cinema' }))
    await waitFor(() => expect(a.confirmar).toHaveBeenCalledWith('c1'))
  })
})

describe('PedidosDoMuse', () => {
  it('sem pedidos, avisa e explica que o Muse só propõe', () => {
    render(<PedidosDoMuse pedidos={[]} acoes={acoes()} />)
    expect(screen.getByText('Nenhum pedido aguardando.')).toBeTruthy()
    expect(screen.getByText(/O Muse e o Claude só propõem/)).toBeTruthy()
  })
  it('mostra o texto inteiro do pedido e o aviso sobre a família e os filhos', () => {
    render(<PedidosDoMuse pedidos={[pedido()]} acoes={acoes()} />)
    expect(screen.getByText('Dentista')).toBeTruthy()
    expect(screen.getByText('Sex 18/12 · 14:00 às 15:00')).toBeTruthy()
    expect(screen.getByText('Clínica Centro')).toBeTruthy()
    expect(screen.getByText(/Criar compromisso · Vence em 23 h/)).toBeTruthy()
    expect(screen.getByText(/inclusive os filhos/)).toBeTruthy()
  })
  it('confirmar chama a ação com o id e recarrega a lista', async () => {
    const a = acoes()
    render(<PedidosDoMuse pedidos={[pedido()]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar: Dentista' }))
    await waitFor(() => expect(a.confirmar).toHaveBeenCalledWith('p1'))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(a.recusar).not.toHaveBeenCalled()
  })
  it('recusar chama a ação de recusa', async () => {
    const a = acoes()
    render(<PedidosDoMuse pedidos={[pedido()]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Recusar: Dentista' }))
    await waitFor(() => expect(a.recusar).toHaveBeenCalledWith('p1'))
    expect(a.confirmar).not.toHaveBeenCalled()
  })
  it('erro ao confirmar aparece, e mesmo assim a lista é recarregada', async () => {
    render(<PedidosDoMuse pedidos={[pedido()]} acoes={acoes({ ok: false, erro: 'Este pedido venceu. Peça ao Muse para propor de novo.' })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar: Dentista' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/venceu/)
    expect(refresh).toHaveBeenCalled()
  })
  it('pedido de excluir de compromisso que sumiu só permite recusar', () => {
    render(<PedidosDoMuse pedidos={[pedido({ acao: 'excluir', rotulo: 'Excluir compromisso', titulo: 'Compromisso que não existe mais', quando: '', local: null, podeConfirmar: false })]} acoes={acoes()} />)
    expect(screen.queryByRole('button', { name: /^Confirmar/ })).toBeNull()
    expect(screen.getByRole('button', { name: /^Recusar/ })).toBeTruthy()
  })
  it('enquanto um pedido é decidido, os botões ficam parados (sem duplo toque)', async () => {
    let solta: (v: unknown) => void = () => {}
    const a = { confirmar: vi.fn(() => new Promise((r) => { solta = r })), recusar: vi.fn() } as unknown as AcoesDosPedidos
    render(<PedidosDoMuse pedidos={[pedido()]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar: Dentista' }))
    await waitFor(() => expect((screen.getByRole('button', { name: 'Recusar: Dentista' }) as HTMLButtonElement).disabled).toBe(true))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar: Dentista' }))
    expect(a.confirmar).toHaveBeenCalledTimes(1)
    solta({ ok: true })
  })
})
