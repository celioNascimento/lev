import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FilaTitular } from './FilaTitular'
import type { AcoesFila } from '@/hooks/useResponderTitular'
import type { SolicitacaoNaFila } from '@/services/solicitacoes-titular'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/titular/fila/acoes', () => ({ responderSolicitacaoAcao: vi.fn() }))

const AGORA = new Date('2026-12-05T12:00:00Z')
const acoes = (): AcoesFila & { responder: ReturnType<typeof vi.fn> } => ({ responder: vi.fn(async () => ({ ok: true as const })) })

const p = (extra: Partial<SolicitacaoNaFila> = {}): SolicitacaoNaFila => ({
  id: 'p1',
  tipo: 'correcao',
  descricao: 'Meu nome está errado',
  estado: 'aberta',
  criadaEm: '2026-12-01T12:00:00Z',
  prazoEm: '2026-12-16T12:00:00Z',
  respondidaEm: null,
  resposta: null,
  emNomeDe: null,
  solicitanteNome: 'Ana',
  solicitanteEmail: 'ana@t.t',
  ...extra,
})

describe('FilaTitular', () => {
  it('conta os pedidos em aberto e avisa que não há e-mail', () => {
    render(<FilaTitular pedidos={[p(), p({ id: 'p2', estado: 'atendida', respondidaEm: '2026-12-02T12:00:00Z', resposta: 'ok' })]} agora={AGORA} acoes={acoes()} />)
    expect(screen.getByText(/1 pedido em aberto/)).toBeTruthy()
    expect(screen.getByText(/ainda não avisa por e-mail/)).toBeTruthy()
  })
  it('mostra quem pediu, com nome e e-mail', () => {
    render(<FilaTitular pedidos={[p()]} agora={AGORA} acoes={acoes()} />)
    expect(screen.getByText(/Ana \(ana@t\.t\)/)).toBeTruthy()
  })
  it('conta já excluída aparece sem e-mail', () => {
    render(<FilaTitular pedidos={[p({ solicitanteNome: null, solicitanteEmail: null })]} agora={AGORA} acoes={acoes()} />)
    expect(screen.getByText(/conta já excluída/)).toBeTruthy()
  })
  it('destaca o prazo: normal, vencendo e vencido', () => {
    const { rerender } = render(<FilaTitular pedidos={[p()]} agora={AGORA} acoes={acoes()} />)
    expect(screen.getByText(/Prazo até 16\/12\/2026/)).toBeTruthy()
    rerender(<FilaTitular pedidos={[p({ prazoEm: '2026-12-07T12:00:00Z' })]} agora={AGORA} acoes={acoes()} />)
    expect(screen.getByText(/Vence em 2 dias/)).toBeTruthy()
    rerender(<FilaTitular pedidos={[p({ prazoEm: '2026-12-04T12:00:00Z' })]} agora={AGORA} acoes={acoes()} />)
    expect(screen.getByText(/Prazo vencido em 04\/12\/2026/)).toBeTruthy()
  })
  it('pedido respondido mostra a resposta e não tem formulário', () => {
    render(<FilaTitular pedidos={[p({ estado: 'negada', respondidaEm: '2026-12-02T12:00:00Z', resposta: 'Não há esse dado.' })]} agora={AGORA} acoes={acoes()} />)
    expect(screen.getByText(/Não há esse dado\./)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Gravar resposta' })).toBeNull()
  })
  it('avisa quando só os mais recentes aparecem', () => {
    render(<FilaTitular pedidos={[p()]} agora={AGORA} limiteAtingido acoes={acoes()} />)
    expect(screen.getByText(/Só os pedidos mais recentes/)).toBeTruthy()
  })
})

describe('FilaTitular: responder', () => {
  it('sem escolher a situação, avisa e não grava', async () => {
    const a = acoes()
    render(<FilaTitular pedidos={[p()]} agora={AGORA} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Gravar resposta' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/situação do pedido/)
    expect(a.responder).not.toHaveBeenCalled()
  })
  it('grava a resposta e atualiza a tela', async () => {
    const a = acoes()
    render(<FilaTitular pedidos={[p()]} agora={AGORA} acoes={a} />)
    fireEvent.change(screen.getByLabelText('Situação'), { target: { value: 'atendida' } })
    fireEvent.change(screen.getByLabelText('Resposta para a pessoa'), { target: { value: 'Corrigido.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gravar resposta' }))
    await waitFor(() => expect(a.responder).toHaveBeenCalledWith({ id: 'p1', estado: 'atendida', resposta: 'Corrigido.' }))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
  })
  it('mostra o erro do servidor', async () => {
    const a = acoes()
    a.responder.mockResolvedValue({ ok: false, erro: 'Escreva a resposta para a pessoa.' })
    render(<FilaTitular pedidos={[p()]} agora={AGORA} acoes={a} />)
    fireEvent.change(screen.getByLabelText('Situação'), { target: { value: 'negada' } })
    fireEvent.click(screen.getByRole('button', { name: 'Gravar resposta' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Escreva a resposta para a pessoa.')
  })
})
