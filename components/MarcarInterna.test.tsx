import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MarcarInterna } from './MarcarInterna'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/app/contas/acoes', () => ({ marcarSaqueAcao: vi.fn(), marcarPessoaDaCasaAcao: vi.fn(), desfazerInternaAcao: vi.fn() }))

const ok = { ok: true as const }
const acoes = () => ({ saque: vi.fn().mockResolvedValue(ok), pessoa: vi.fn().mockResolvedValue(ok), desfazer: vi.fn().mockResolvedValue(ok) })
const destinos = [{ id: 'd1', nome: 'Dinheiro' }, { id: 'd2', nome: 'Cofre' }]
const pix = { id: 't1', descricao: 'Transferência enviada pelo Pix|Giselle G', interna: null, saida: true, pessoa: 'Giselle G' }

describe('MarcarInterna', () => {
  it('marca como saque na conta escolhida e fecha', async () => {
    const a = acoes()
    render(<MarcarInterna linha={pix} destinos={destinos} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: /Não foi gasto\?/ }))
    fireEvent.change(screen.getByLabelText('Conta que recebeu o dinheiro'), { target: { value: 'd2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como saque' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(a.saque).toHaveBeenCalledWith({ transacaoId: 't1', contaDestinoId: 'd2' })
  })
  it('marca a pessoa da casa', async () => {
    const a = acoes()
    render(<MarcarInterna linha={pix} destinos={destinos} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: /Não foi gasto\?/ }))
    expect(screen.getByText(/É Pix para Giselle G, da casa/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Marcar Giselle G como da casa' }))
    await waitFor(() => expect(a.pessoa).toHaveBeenCalledWith({ transacaoId: 't1' }))
  })
  it('sem conta Dinheiro manda criar uma antes', () => {
    render(<MarcarInterna linha={pix} destinos={[]} acoes={acoes()} />)
    fireEvent.click(screen.getByRole('button', { name: /Não foi gasto\?/ }))
    expect(screen.getByRole('link', { name: 'Lançar à mão' }).getAttribute('href')).toBe('/contas/lancamento')
    expect(screen.queryByRole('button', { name: 'Marcar como saque' })).toBeNull()
  })
  it('entrada sem nome de pessoa explica que não dá para marcar', () => {
    render(<MarcarInterna linha={{ ...pix, descricao: 'Depósito', saida: false, pessoa: null }} destinos={destinos} acoes={acoes()} />)
    fireEvent.click(screen.getByRole('button', { name: /Não foi gasto\?/ }))
    expect(screen.getByText(/Só saques e Pix com nome/)).toBeTruthy()
  })
  it('já marcada: mostra o efeito e desfaz', async () => {
    const a = acoes()
    render(<MarcarInterna linha={{ ...pix, interna: 'pessoa' }} destinos={destinos} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: /Desfazer marca/ }))
    expect(screen.getByText(/Os Pix com Giselle G não contam como gasto/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    await waitFor(() => expect(a.desfazer).toHaveBeenCalledWith({ transacaoId: 't1' }))
  })
  it('mostra o erro e mantém a janela aberta', async () => {
    const a = { ...acoes(), saque: vi.fn().mockResolvedValue({ ok: false, erro: 'Saque é uma saída da conta.' }) }
    render(<MarcarInterna linha={pix} destinos={destinos} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: /Não foi gasto\?/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como saque' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/saída/)
    expect(screen.getByRole('dialog')).toBeTruthy()
  })
})
