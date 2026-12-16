import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AcoesPedidos } from '@/hooks/usePedidos'
import type { Membro } from '@/lib/quadro/agenda'
import type { Pedido } from '@/lib/quadro/pedidos'
import { QuadroPedidos } from './QuadroPedidos'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/quadro/acoes', () => ({ criarPedidoAcao: vi.fn(), verPedidoAcao: vi.fn(), responderPedidoAcao: vi.fn() }))

const HOJE = '2026-12-04'
const MEMBROS: Membro[] = [
  { userId: 'ana', nome: 'Ana', papel: 'adulto' },
  { userId: 'beto', nome: 'Beto', papel: 'adulto' },
  { userId: 'leo', nome: 'Léo', papel: 'filho' },
]
const ped = (o: Partial<Pedido> = {}): Pedido => ({ id: 'p1', filhoId: 'leo', titulo: 'Aniversário do João', dia: '2026-12-12', horaInicio: '15:00', local: 'Casa do João', recado: 'Volto às 18h', situacao: 'aberto', recadoResposta: null, compromissoId: null, criadaEm: '2026-12-04T10:00:00Z', ...o })

function acoes(): AcoesPedidos {
  return { criar: vi.fn(async () => ({ ok: true as const })), ver: vi.fn(async () => ({ ok: true as const })), responder: vi.fn(async () => ({ ok: true as const })) }
}
const base = { vistos: [], respostas: [], membros: MEMBROS, hoje: HOJE }

beforeEach(() => refresh.mockClear())
afterEach(cleanup)

describe('QuadroPedidos: adulto e alteração', () => {
  it('o adulto vê "pediu para cancelar" e o aviso de que responder não muda a Agenda', () => {
    const alt = ped({ tipo: 'cancelar', alvoId: 'c1', alvoTitulo: 'Dentista', titulo: 'Dentista', horaInicio: null, local: null, recado: null })
    render(<QuadroPedidos {...base} pedidos={[alt]} vistos={[{ pedidoId: 'p1', userId: 'ana' }]} eu="ana" papel="adulto" acoes={acoes()} />)
    expect(screen.getByText('Cancelar: Dentista')).toBeTruthy()
    expect(screen.getByText(/Léo pediu para cancelar/)).toBeTruthy()
    expect(screen.getByText(/não muda a Agenda sozinho/)).toBeTruthy()
  })
  it('pedido de sempre continua igual: sem aviso de Agenda', () => {
    render(<QuadroPedidos {...base} pedidos={[ped()]} vistos={[{ pedidoId: 'p1', userId: 'ana' }]} eu="ana" papel="adulto" acoes={acoes()} />)
    expect(screen.getByText('Aniversário do João')).toBeTruthy()
    expect(screen.queryByText(/não muda a Agenda sozinho/)).toBeNull()
  })
})

describe('QuadroPedidos: filho', () => {
  it('pede permissão e o formulário fecha', async () => {
    const a = acoes()
    render(<QuadroPedidos {...base} pedidos={[]} eu="leo" papel="filho" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Pedir permissão' }))
    fireEvent.change(screen.getByLabelText('O que você quer fazer?'), { target: { value: 'Cinema' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }))
    await waitFor(() => expect(a.criar).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'Cinema', dia: HOJE })))
    await waitFor(() => expect(screen.queryByLabelText('O que você quer fazer?')).toBeNull())
  })
  it('o pedido de alteração aparece como "Mudar: …" e, aprovado, avisa que os pais ajustam a Agenda', () => {
    const alt = ped({ tipo: 'mudar', alvoId: 'c1', alvoTitulo: 'Dentista', titulo: 'Dentista' })
    const { rerender } = render(<QuadroPedidos {...base} pedidos={[alt]} eu="leo" papel="filho" acoes={acoes()} />)
    expect(screen.getByText('Mudar: Dentista')).toBeTruthy()
    rerender(<QuadroPedidos {...base} pedidos={[{ ...alt, situacao: 'aprovado' }]} eu="leo" papel="filho" acoes={acoes()} />)
    expect(screen.getByText('Seus pais vão ajustar a Agenda.')).toBeTruthy()
    expect(screen.queryByText('Já está na Agenda.')).toBeNull()
  })
  it('vê o pedido como "aguardando" e não vê botões de resposta nem quem viu', () => {
    render(<QuadroPedidos {...base} pedidos={[ped()]} eu="leo" papel="filho" acoes={acoes()} />)
    expect(screen.getByText('Aguardando seus pais')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Abrir pedido' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Pode' })).toBeNull()
    expect(screen.queryByText(/ainda não viu/)).toBeNull()
  })
  it('vê a decisão e o recado quando liberada', () => {
    render(<QuadroPedidos {...base} pedidos={[ped({ situacao: 'aprovado', recadoResposta: 'divirta-se', compromissoId: 'c1' })]} eu="leo" papel="filho" acoes={acoes()} />)
    expect(screen.getByText('Pode!')).toBeTruthy()
    expect(screen.getByText(/divirta-se/)).toBeTruthy()
    expect(screen.getByText('Já está na Agenda.')).toBeTruthy()
  })
  it('mostra o erro do servidor', async () => {
    const a = acoes()
    a.criar = vi.fn(async () => ({ ok: false as const, erro: 'Esse dia já passou.' }))
    render(<QuadroPedidos {...base} pedidos={[]} eu="leo" papel="filho" acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Pedir permissão' }))
    fireEvent.change(screen.getByLabelText('O que você quer fazer?'), { target: { value: 'Cinema' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Esse dia já passou.')
  })
})

describe('QuadroPedidos: adulto', () => {
  it('não vê o formulário de pedir; vê quem já viu; abre o pedido com um toque', async () => {
    const a = acoes()
    render(<QuadroPedidos {...base} pedidos={[ped()]} vistos={[{ pedidoId: 'p1', userId: 'beto' }]} eu="ana" papel="adulto" acoes={a} />)
    expect(screen.queryByRole('button', { name: 'Pedir permissão' })).toBeNull()
    expect(screen.getByText('Ana: ainda não viu')).toBeTruthy()
    expect(screen.getByText('Beto: já viu')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Pode' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir pedido' }))
    await waitFor(() => expect(a.ver).toHaveBeenCalledWith('p1'))
  })
  it('depois de abrir, responde com recado', async () => {
    const a = acoes()
    render(<QuadroPedidos {...base} pedidos={[ped()]} vistos={[{ pedidoId: 'p1', userId: 'ana' }]} eu="ana" papel="adulto" acoes={a} />)
    expect(screen.getByText(/Casa do João/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText(/Recado para Léo/), { target: { value: 'volte cedo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Pode' }))
    await waitFor(() => expect(a.responder).toHaveBeenCalledWith({ pedidoId: 'p1', decisao: 'pode', recado: 'volte cedo' }))
  })
  it('pedido em "conversar" avisa que as respostas foram diferentes', () => {
    render(<QuadroPedidos {...base} pedidos={[ped({ situacao: 'conversar' })]} vistos={[{ pedidoId: 'p1', userId: 'ana' }, { pedidoId: 'p1', userId: 'beto' }]} respostas={[{ pedidoId: 'p1', userId: 'ana', decisao: 'pode', recado: null }, { pedidoId: 'p1', userId: 'beto', decisao: 'nao_pode', recado: null }]} eu="ana" papel="adulto" acoes={acoes()} />)
    expect(screen.getByText(/responderam diferente/)).toBeTruthy()
  })
})

describe('QuadroPedidos: tablet', () => {
  it('não mostra pedido nenhum', () => {
    render(<QuadroPedidos {...base} pedidos={[]} eu="tab" papel="quadro" acoes={acoes()} />)
    expect(screen.getByText(/só no celular/)).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
