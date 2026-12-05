import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Titular } from './Titular'
import type { AcoesTitular } from '@/hooks/useSolicitarTitular'
import type { Solicitacao } from '@/services/solicitacoes-titular'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/titular/acoes', () => ({ abrirSolicitacaoAcao: vi.fn() }))

const acoes = (): AcoesTitular & { abrir: ReturnType<typeof vi.fn> } => ({ abrir: vi.fn(async () => ({ ok: true as const })) })

const pedido = (extra: Partial<Solicitacao> = {}): Solicitacao => ({
  id: 'p1',
  tipo: 'correcao',
  descricao: 'Meu nome está errado',
  estado: 'aberta',
  criadaEm: '2026-12-05T12:00:00Z',
  prazoEm: '2026-12-20T12:00:00Z',
  respondidaEm: null,
  resposta: null,
  emNomeDe: null,
  ...extra,
})

describe('Titular: abrir pedido', () => {
  it('mostra o prazo de 15 dias e o que se resolve na hora, com os links', () => {
    render(<Titular filhos={[]} pedidos={[]} acoes={acoes()} />)
    expect(screen.getAllByText(/15 dias/).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: 'Ir para Meus dados' }).getAttribute('href')).toBe('/meus-dados')
    expect(screen.getByRole('link', { name: 'Ir para a exclusão' }).getAttribute('href')).toBe('/excluir-conta')
    expect(screen.getByRole('link', { name: 'Ver meus bancos' }).getAttribute('href')).toBe('/contas/configuracoes/adicionar-banco')
  })
  it('exclusão da conta não é um tipo de pedido', () => {
    render(<Titular filhos={[]} pedidos={[]} acoes={acoes()} />)
    const opcoes = screen.getAllByRole('option').map((o) => o.textContent)
    expect(opcoes.some((t) => /excluir/i.test(t ?? ''))).toBe(false)
  })
  it('sem escolher o tipo ou sem texto, avisa e não envia', async () => {
    const a = acoes()
    render(<Titular filhos={[]} pedidos={[]} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/tipo de pedido/)
    fireEvent.change(screen.getByLabelText('O que você precisa'), { target: { value: 'correcao' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Conte o que você precisa/))
    expect(a.abrir).not.toHaveBeenCalled()
  })
  it('com tipo e texto, envia, limpa o formulário e atualiza a tela', async () => {
    const a = acoes()
    render(<Titular filhos={[]} pedidos={[]} acoes={a} />)
    fireEvent.change(screen.getByLabelText('O que você precisa'), { target: { value: 'correcao' } })
    fireEvent.change(screen.getByLabelText('Conte o que você precisa'), { target: { value: 'Meu nome está errado' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }))
    await waitFor(() => expect(a.abrir).toHaveBeenCalledWith({ tipo: 'correcao', descricao: 'Meu nome está errado', emNomeDe: null }))
    expect((await screen.findByRole('status')).textContent).toMatch(/Pedido recebido/)
    expect((screen.getByLabelText('Conte o que você precisa') as HTMLTextAreaElement).value).toBe('')
    expect(refresh).toHaveBeenCalled()
  })
  it('com filhos, dá para pedir em nome de um deles', async () => {
    const a = acoes()
    render(<Titular filhos={[{ id: 'f1', nome: 'Caio' }]} pedidos={[]} acoes={a} />)
    fireEvent.change(screen.getByLabelText('O que você precisa'), { target: { value: 'acesso' } })
    fireEvent.change(screen.getByLabelText('De quem são os dados'), { target: { value: 'f1' } })
    fireEvent.change(screen.getByLabelText('Conte o que você precisa'), { target: { value: 'Quero saber o que há do Caio' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }))
    await waitFor(() => expect(a.abrir).toHaveBeenCalledWith({ tipo: 'acesso', descricao: 'Quero saber o que há do Caio', emNomeDe: 'f1' }))
  })
  it('sem filhos, não pergunta de quem são os dados', () => {
    render(<Titular filhos={[]} pedidos={[]} acoes={acoes()} />)
    expect(screen.queryByLabelText('De quem são os dados')).toBeNull()
  })
  it('mostra o erro do servidor', async () => {
    const a = acoes()
    a.abrir.mockResolvedValue({ ok: false, erro: 'Você já tem 5 pedidos em aberto.' })
    render(<Titular filhos={[]} pedidos={[]} acoes={a} />)
    fireEvent.change(screen.getByLabelText('O que você precisa'), { target: { value: 'outro' } })
    fireEvent.change(screen.getByLabelText('Conte o que você precisa'), { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Você já tem 5 pedidos em aberto.')
  })
})

describe('Titular: meus pedidos', () => {
  it('sem pedidos, diz isso', () => {
    render(<Titular filhos={[]} pedidos={[]} acoes={acoes()} />)
    expect(screen.getByText('Você ainda não abriu nenhum pedido.')).toBeTruthy()
  })
  it('pedido em aberto mostra a situação e o prazo', () => {
    render(<Titular filhos={[]} pedidos={[pedido()]} acoes={acoes()} />)
    expect(screen.getByText('Recebido')).toBeTruthy()
    expect(screen.getByText(/Resposta até 20\/12\/2026/)).toBeTruthy()
  })
  it('pedido respondido mostra a resposta e o nome do filho, se for o caso', () => {
    render(<Titular filhos={[]} pedidos={[pedido({ estado: 'atendida', respondidaEm: '2026-12-08T12:00:00Z', resposta: 'Corrigido.', emNomeDe: 'Caio' })]} acoes={acoes()} />)
    expect(screen.getByText('Atendido')).toBeTruthy()
    expect(screen.getByText(/Respondido em 08\/12\/2026/)).toBeTruthy()
    expect(screen.getByText(/Corrigido\./)).toBeTruthy()
    expect(screen.getByText('Em nome de Caio')).toBeTruthy()
  })
  it('só o encarregado vê o atalho para a fila', () => {
    const { rerender } = render(<Titular filhos={[]} pedidos={[]} acoes={acoes()} />)
    expect(screen.queryByRole('link', { name: /fila de pedidos/ })).toBeNull()
    rerender(<Titular filhos={[]} pedidos={[]} ehEncarregado acoes={acoes()} />)
    expect(screen.getByRole('link', { name: /fila de pedidos/ }).getAttribute('href')).toBe('/titular/fila')
  })
})
