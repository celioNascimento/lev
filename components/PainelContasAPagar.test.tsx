import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }), usePathname: () => '/contas/pagar', useSearchParams: () => new URLSearchParams() }))
vi.mock('@/app/contas/acoes', () => ({
  criarContaAPagarAcao: vi.fn(), editarContaAPagarAcao: vi.fn(), encerrarContaAPagarAcao: vi.fn(),
  excluirContaAPagarAcao: vi.fn(), marcarContaPagaAcao: vi.fn(), desmarcarContaPagaAcao: vi.fn(),
}))
vi.mock('@/components/MenuLev', () => ({ MenuLev: () => null }))
vi.mock('@/components/MenuAcoes', () => ({ MenuAcoes: () => null }))

import type { AcoesContasAPagar } from '@/hooks/useContasAPagar'
import { linhaDeFatura, resumirContas, type OcorrenciaConta } from '@/lib/financas/contas-a-pagar'
import { PainelContasAPagar } from './PainelContasAPagar'

const HOJE = '2026-12-04'
const base = { tipo: 'conta' as const, grupo: 'Moradia', sub: null, recorrencia: 'mensal' as const, competencia: '2026-12' }
const luz: OcorrenciaConta = { ...base, contaId: 'a', nome: 'Luz', vencimento: '2026-12-10', valorEstimado: 120, pagamento: null, situacao: 'a_vencer' }
const agua: OcorrenciaConta = { ...base, contaId: 'b', nome: 'Água', vencimento: '2026-12-02', valorEstimado: 80, pagamento: null, situacao: 'atrasada' }
const internet: OcorrenciaConta = {
  ...base, contaId: 'c', nome: 'Internet', vencimento: '2026-12-01', valorEstimado: 100, situacao: 'paga',
  pagamento: { contaId: 'c', competencia: '2026-12', valorReal: 99.9, pagoEm: '2026-12-01', forma: 'banco', transacaoId: null },
}
const antiga: OcorrenciaConta = { ...base, contaId: 'd', nome: 'Gás', competencia: '2026-11', vencimento: '2026-11-20', valorEstimado: 60, pagamento: null, situacao: 'atrasada' }
const fatura = linhaDeFatura({ cartaoId: 'k1', nome: 'Fatura Nubank', competencia: '2026-12', vencimento: '2026-12-07', valor: 900, paga: false }, HOJE)

const ok = async () => ({ ok: true as const })
const acoesFalsas = (): AcoesContasAPagar => ({ criar: vi.fn(ok), editar: vi.fn(ok), encerrar: vi.fn(ok), excluir: vi.fn(ok), marcar: vi.fn(ok), desmarcar: vi.fn(ok) }) as unknown as AcoesContasAPagar

function montar(acoes = acoesFalsas(), extras: Partial<Parameters<typeof PainelContasAPagar>[0]> = {}) {
  const doMes = [internet, agua, luz, fatura]
  const atrasadas = [antiga]
  render(
    <PainelContasAPagar
      mes={{ atual: '2026-12', hoje: '2026-12', limite: '2027-12' }}
      doMes={doMes}
      atrasadas={atrasadas}
      resumo={resumirContas([...atrasadas, ...doMes])}
      grupos={['Moradia', 'Mercado']}
      manuais={[{ id: 'm1', nome: 'Dinheiro' }]}
      hoje={HOJE}
      acoes={acoes}
      {...extras}
    />,
  )
  return acoes
}

describe('PainelContasAPagar', () => {
  it('mostra o que falta (pelo estimado), o já pago (pelo real) e as atrasadas', () => {
    montar()
    // falta: gás 60 + água 80 + luz 120 + fatura 900 = 1.160; pago: 99,90
    expect(screen.getByText(/1\.160,00/)).toBeTruthy()
    expect(screen.getAllByText(/99,90/)).toHaveLength(2) // no resumo e na linha da Internet
    expect(screen.getByText(/4 contas, 2 atrasadas/)).toBeTruthy()
    const atrasadas = screen.getByRole('region', { name: /Atrasadas de meses anteriores/ })
    expect(within(atrasadas).getByText('Gás')).toBeTruthy()
    expect(within(atrasadas).getByText('Venceu 20/11')).toBeTruthy()
  })

  it('cada linha diz a situação; a fatura do cartão abre o cartão e não tem botão de pagar', () => {
    montar()
    expect(screen.getByText('Paga em 01/12')).toBeTruthy()
    expect(screen.getByText('Vence 10/12')).toBeTruthy()
    const link = screen.getByRole('link', { name: /Fatura Nubank/ })
    expect(link.getAttribute('href')).toBe('/contas/cartao/k1?mes=2026-12')
    expect(screen.queryByRole('button', { name: 'Pagar Fatura Nubank' })).toBeNull()
    expect(screen.getByLabelText('Paga')).toBeTruthy()
  })

  it('pagar pelo banco: valor em branco, só envia a forma e o mês', async () => {
    const acoes = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Pagar Luz' }))
    await userEvent.click(screen.getByRole('button', { name: 'Pago pelo banco' }))
    await waitFor(() => expect(acoes.marcar).toHaveBeenCalledTimes(1))
    expect(acoes.marcar).toHaveBeenCalledWith({ contaId: 'a', competencia: '2026-12', forma: 'banco', valorReal: '', pagoEm: HOJE, contaManualId: undefined })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('pagar em dinheiro com valor real e conta manual', async () => {
    const acoes = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Pagar Água' }))
    await userEvent.type(screen.getByLabelText(/Valor pago/), '77,50')
    await userEvent.click(screen.getByRole('button', { name: /Pago em dinheiro/ }))
    await waitFor(() => expect(acoes.marcar).toHaveBeenCalledWith({ contaId: 'b', competencia: '2026-12', forma: 'dinheiro', valorReal: '77,50', pagoEm: HOJE, contaManualId: 'm1' }))
  })

  it('mostra o erro do servidor e mantém a folha aberta', async () => {
    const acoes = acoesFalsas()
    ;(acoes.marcar as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: false, erro: 'Esta conta já está marcada como paga neste mês.' })
    montar(acoes)
    await userEvent.click(screen.getByRole('button', { name: 'Pagar Luz' }))
    await userEvent.click(screen.getByRole('button', { name: 'Pago pelo banco' }))
    expect((await screen.findByRole('alert')).textContent).toContain('já está marcada')
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('desmarcar uma conta paga e avisar quando o gasto em dinheiro também sai', async () => {
    const acoes = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Opções de Internet' }))
    await userEvent.click(screen.getByRole('button', { name: 'Desmarcar como paga' }))
    await waitFor(() => expect(acoes.desmarcar).toHaveBeenCalledWith({ contaId: 'c', competencia: '2026-12' }))
  })

  it('encerrar a partir do mês seguinte e excluir com confirmação', async () => {
    const acoes = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Opções de Luz' }))
    await userEvent.click(screen.getByRole('button', { name: 'Encerrar a partir deste mês' }))
    await waitFor(() => expect(acoes.encerrar).toHaveBeenCalledWith({ id: 'a', mes: '2027-01' }))
    await userEvent.click(screen.getByRole('button', { name: 'Opções de Luz' }))
    await userEvent.click(screen.getByRole('button', { name: 'Excluir conta' }))
    expect(acoes.excluir).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Sim, excluir a conta' }))
    await waitFor(() => expect(acoes.excluir).toHaveBeenCalledWith('a'))
  })

  it('nova conta mensal: envia os campos digitados', async () => {
    const acoes = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Nova conta' }))
    await userEvent.type(screen.getByLabelText('Nome'), 'Internet')
    await userEvent.type(screen.getByLabelText(/Dia do vencimento/), '15')
    await userEvent.type(screen.getByLabelText(/Valor estimado/), '99,90')
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar conta' }))
    await waitFor(() => expect(acoes.criar).toHaveBeenCalledWith({ nome: 'Internet', grupo: 'Moradia', sub: '', recorrencia: 'mensal', dia: '15', mes: '1', data: '', valorEstimado: '99,90' }))
  })

  it('nova conta avulsa pede a data, anual pede o mês', async () => {
    montar()
    await userEvent.click(screen.getByRole('button', { name: 'Nova conta' }))
    await userEvent.click(screen.getByLabelText('Uma vez'))
    expect(screen.getByLabelText('Vence em')).toBeTruthy()
    expect(screen.queryByLabelText(/Dia do vencimento/)).toBeNull()
    await userEvent.click(screen.getByLabelText('Todo ano'))
    expect(screen.getByLabelText('Mês')).toBeTruthy()
  })

  it('sem nenhuma conta, convida a cadastrar a primeira', () => {
    montar(acoesFalsas(), { doMes: [], atrasadas: [], resumo: resumirContas([]) })
    expect(screen.getByText(/Nenhuma conta para este mês/)).toBeTruthy()
    expect(screen.getByText('Tudo pago')).toBeTruthy()
  })
})
