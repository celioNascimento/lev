import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MarcarContaAPagar } from './MarcarContaAPagar'
import type { DadosDaSaida, LancamentoDaConta } from '@/lib/financas/contas-a-pagar-da-saida'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/app/contas/acoes', () => ({ criarContaDaSaidaAcao: vi.fn(), vincularAoExtratoAcao: vi.fn() }))

const ok = { ok: true as const }
const acoes = () => ({ criar: vi.fn().mockResolvedValue(ok), vincular: vi.fn().mockResolvedValue(ok) })
const grupos = ['Casa e contas', 'Lazer']
const dados = (extra: Partial<DadosDaSaida> = {}): DadosDaSaida => ({ hoje: '2026-12-06', ligadas: [], abertas: [], ...extra })
const lanc = (extra: Partial<LancamentoDaConta> = {}): LancamentoDaConta => ({ id: 't1', descricao: 'Pix enviado | CPFL Paulista', valor: 118.4, dia: '2026-12-04', tipo: 'corrente', grupo: 'Casa e contas', sub: 'Energia', ...extra })
const abrir = () => fireEvent.click(screen.getByRole('button', { name: /É uma conta a pagar\?/ }))

describe('MarcarContaAPagar', () => {
  it('cria a conta com o formulário já preenchido e fecha', async () => {
    const a = acoes()
    render(<MarcarContaAPagar lancamento={lanc()} dados={dados()} grupos={grupos} acoes={a as never} />)
    abrir()
    expect(screen.getByText(/já paga, ligada a este lançamento/)).toBeTruthy()
    expect((screen.getByLabelText('Dia do vencimento') as HTMLInputElement).value).toBe('4')
    expect((screen.getByLabelText('Valor estimado (R$)') as HTMLInputElement).value).toBe('118,4')
    expect((screen.getByLabelText('Categoria') as HTMLSelectElement).value).toBe('Casa e contas')
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(a.criar).toHaveBeenCalledWith(expect.objectContaining({ transacaoId: 't1', grupo: 'Casa e contas', sub: 'Energia', recorrencia: 'mensal', dia: '4', valorEstimado: '118,4' }))
  })

  it('não aparece em lançamento que já virou conta ou já está ligado a um pagamento', () => {
    render(<MarcarContaAPagar lancamento={lanc()} dados={dados({ ligadas: ['t1'] })} grupos={grupos} acoes={acoes() as never} />)
    expect(screen.queryByRole('button', { name: /É uma conta a pagar\?/ })).toBeNull()
  })

  it('saída de mês anterior: explica que é só modelo e não oferece "uma vez"', () => {
    render(<MarcarContaAPagar lancamento={lanc({ dia: '2026-11-28' })} dados={dados()} grupos={grupos} acoes={acoes() as never} />)
    abrir()
    expect(screen.getByText(/serve só de modelo/)).toBeTruthy()
    expect(screen.queryByText('Uma vez')).toBeNull()
    expect(screen.getByText('Todo mês')).toBeTruthy()
  })

  it('compra do cartão: explica "No cartão" e deixa escolher o mês se for anual', () => {
    render(<MarcarContaAPagar lancamento={lanc({ tipo: 'cartao', dia: '2026-12-03' })} dados={dados()} grupos={grupos} acoes={acoes() as never} />)
    abrir()
    expect(screen.getByText(/aparece na lista como "No cartão"|fica na lista como "No cartão"/)).toBeTruthy()
    fireEvent.click(screen.getByLabelText('Todo ano'))
    expect(screen.getByLabelText('Mês')).toBeTruthy()
  })

  it('conta que nasce paga e é anual não pergunta o mês (é o do lançamento); "uma vez" mostra a data fixa', () => {
    render(<MarcarContaAPagar lancamento={lanc()} dados={dados()} grupos={grupos} acoes={acoes() as never} />)
    abrir()
    fireEvent.click(screen.getByLabelText('Todo ano'))
    expect(screen.queryByLabelText('Mês')).toBeNull()
    fireEvent.click(screen.getByLabelText('Uma vez'))
    expect(screen.getByText(/Vence em 04\/12, o dia do lançamento/)).toBeTruthy()
  })

  it('categoria desconhecida: obriga a escolher antes de criar', () => {
    render(<MarcarContaAPagar lancamento={lanc({ grupo: 'Para revisar', sub: null })} dados={dados()} grupos={grupos} acoes={acoes() as never} />)
    abrir()
    expect((screen.getByRole('button', { name: 'Criar conta' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Categoria'), { target: { value: 'Lazer' } })
    expect((screen.getByRole('button', { name: 'Criar conta' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('oferece vincular à conta parecida e usa a ação de vincular', async () => {
    const a = acoes()
    const abertas = [{ contaId: 'c1', competencia: '2026-12', nome: 'Luz', grupo: 'Casa e contas', sub: 'Energia', vencimento: '2026-12-10', valorEstimado: 120 }]
    render(<MarcarContaAPagar lancamento={lanc()} dados={dados({ abertas })} grupos={grupos} acoes={a as never} />)
    abrir()
    const secao = screen.getByRole('region', { name: 'Contas parecidas' })
    fireEvent.click(within(secao).getByRole('button', { name: /Vincular à conta Luz/ }))
    await waitFor(() => expect(a.vincular).toHaveBeenCalledWith({ contaId: 'c1', competencia: '2026-12', transacaoId: 't1' }))
    expect(a.criar).not.toHaveBeenCalled()
  })

  it('compra do cartão e gasto manual não oferecem vincular', () => {
    const abertas = [{ contaId: 'c1', competencia: '2026-12', nome: 'Luz', grupo: 'Casa e contas', sub: 'Energia', vencimento: '2026-12-10', valorEstimado: 120 }]
    render(<MarcarContaAPagar lancamento={lanc({ tipo: 'manual' })} dados={dados({ abertas })} grupos={grupos} acoes={acoes() as never} />)
    abrir()
    expect(screen.queryByRole('region', { name: 'Contas parecidas' })).toBeNull()
  })

  it('mostra o erro do servidor e mantém a folha aberta', async () => {
    const a = { criar: vi.fn().mockResolvedValue({ ok: false, erro: 'Esta movimentação já virou uma conta a pagar.' }), vincular: vi.fn() }
    render(<MarcarContaAPagar lancamento={lanc()} dados={dados()} grupos={grupos} acoes={a as never} />)
    abrir()
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('dialog')).toBeTruthy()
  })
})
