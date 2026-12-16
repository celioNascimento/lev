import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ExcluirConta } from './ExcluirConta'
import type { AcoesExclusao } from '@/hooks/useExcluirConta'
import type { SituacaoDaExclusao } from '@/services/exclusao-conta'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/excluir-conta/acoes', () => ({ pedirExclusaoAcao: vi.fn(), cancelarExclusaoAcao: vi.fn() }))

const acoes = (): AcoesExclusao & { pedir: ReturnType<typeof vi.fn>; cancelar: ReturnType<typeof vi.fn> } => ({
  pedir: vi.fn(async () => ({ ok: true as const })),
  cancelar: vi.fn(async () => ({ ok: true as const })),
})

const podePedir = (extra: Partial<Extract<SituacaoDaExclusao, { tipo: 'pode_pedir' }>> = {}): Extract<SituacaoDaExclusao, { tipo: 'pode_pedir' }> => ({
  tipo: 'pode_pedir',
  destino: { tipo: 'passa_ao_filho', herdeiroId: 'f', herdeiroNome: 'Caio' },
  herdeiroNome: 'Caio',
  bancosAutorizados: 0,
  ...extra,
})

describe('ExcluirConta: pedir', () => {
  it('explica o que acontece, inclusive a passagem da Família ao filho', () => {
    render(<ExcluirConta situacao={podePedir()} acoes={acoes()} />)
    expect(screen.getByText(/a Família passa para Caio/)).toBeTruthy()
    expect(screen.getAllByText(/30 dias/).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: /Baixe seus dados/ }).getAttribute('href')).toBe('/meus-dados')
  })
  it('sem herdeiro, avisa que a Família e a ficha dos filhos sem acesso também saem', () => {
    render(<ExcluirConta situacao={podePedir({ destino: { tipo: 'familia_apagada', filhosSemAcesso: 2 }, herdeiroNome: null })} acoes={acoes()} />)
    expect(screen.getByText(/ficha dos filhos que ainda não têm acesso/)).toBeTruthy()
    expect(screen.queryByText(/única pessoa da Família/)).toBeNull()
  })
  it('única pessoa e sem filhos sem acesso: o texto de sempre', () => {
    render(<ExcluirConta situacao={podePedir({ destino: { tipo: 'familia_apagada', filhosSemAcesso: 0 }, herdeiroNome: null })} acoes={acoes()} />)
    expect(screen.getByText(/única pessoa da Família/)).toBeTruthy()
  })
  it('sem bancos autorizados na Família, não pergunta sobre bancos', () => {
    render(<ExcluirConta situacao={podePedir()} acoes={acoes()} />)
    expect(screen.queryByText(/Bancos da Família que você autorizou/)).toBeNull()
  })
  it('sem a palavra e a caixa, avisa e não pede', async () => {
    const a = acoes()
    render(<ExcluirConta situacao={podePedir()} acoes={a} />)
    fireEvent.click(screen.getByRole('button', { name: 'Pedir a exclusão da minha conta' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/digite EXCLUIR/)
    expect(a.pedir).not.toHaveBeenCalled()
  })
  it('com a palavra e a caixa, pede e atualiza a tela; a escolha dos bancos vai junto', async () => {
    const a = acoes()
    render(<ExcluirConta situacao={podePedir({ bancosAutorizados: 1 })} acoes={a} />)
    fireEvent.click(screen.getByRole('radio', { name: /Desconectar/ }))
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'excluir' } })
    fireEvent.click(screen.getByRole('button', { name: 'Pedir a exclusão da minha conta' }))
    await waitFor(() => expect(a.pedir).toHaveBeenCalledWith({ confirmacao: 'excluir', entendi: true, desconectarBancos: true }))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
  })
  it('mostra o erro do servidor', async () => {
    const a = acoes()
    a.pedir.mockResolvedValue({ ok: false, erro: 'Só um adulto pode pedir.' })
    render(<ExcluirConta situacao={podePedir()} acoes={a} />)
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'EXCLUIR' } })
    fireEvent.click(screen.getByRole('button', { name: 'Pedir a exclusão da minha conta' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Só um adulto pode pedir.')
  })
})

describe('ExcluirConta: carência', () => {
  const pedido = { id: 'p', executarEm: '2027-01-04T12:00:00Z', desconectarBancos: false }
  it('mostra os dias que faltam e deixa desistir', async () => {
    const a = acoes()
    render(<ExcluirConta situacao={{ tipo: 'pedido', pedido }} agora={new Date('2026-12-05T12:00:00Z')} acoes={a} />)
    expect(screen.getByText(/excluída em 30 dias/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Cancelar a exclusão/ }))
    await waitFor(() => expect(a.cancelar).toHaveBeenCalled())
    await waitFor(() => expect(refresh).toHaveBeenCalled())
  })
  it('no último dia, fala no singular', () => {
    render(<ExcluirConta situacao={{ tipo: 'pedido', pedido }} agora={new Date('2027-01-04T00:00:00Z')} acoes={acoes()} />)
    expect(screen.getByText(/em 1 dia\./)).toBeTruthy()
  })
})
