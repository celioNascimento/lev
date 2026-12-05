import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({ confirmarFaturaAcao: vi.fn() }))

import type { ItemConfirmacao } from '@/lib/financas/confirmar-fatura'
import { ConfirmarFatura } from './ConfirmarFatura'

// Dados inventados; nada de valores reais no repositório.
const item = (id: string, descricao: string, valor: number, dia: string, atual: string): ItemConfirmacao => ({ id, descricao, valor, dia, atual, padrao: atual, ajustada: false })
const ITENS = [
  item('a', 'Mercado Alfa', 100, '2026-11-29', '2026-12'),
  item('b', 'Posto Beta', 50, '2026-11-28', '2026-12'),
  item('c', 'Loja Gama', 30, '2026-11-30', '2027-01'),
]

const montar = (o: Partial<Parameters<typeof ConfirmarFatura>[0]> = {}) => {
  const acao = vi.fn(async () => ({ ok: true as const }))
  render(<ConfirmarFatura contaId="cartao-1" mes="2026-12" fechamento="2026-11-30" somaFatura={1000} itens={ITENS} acao={acao} {...o} />)
  return acao
}

describe('ConfirmarFatura: hora', () => {
  it('mostra a hora da compra ao lado do dia, quando existe', () => {
    montar({ itens: [{ ...ITENS[0], hora: '22:16' }, ITENS[1], ITENS[2]] })
    expect(screen.getByText(/29\/11 22:16 · Mercado Alfa/)).toBeTruthy()
    expect(screen.getByText(/28\/11 · Posto Beta/)).toBeTruthy()
  })
})

describe('ConfirmarFatura', () => {
  it('explica o que fazer e traz o dia do fechamento', () => {
    montar()
    expect(screen.getByRole('heading', { name: /Confirme a fatura de dezembro/ })).toBeTruthy()
    expect(screen.getByText(/fechou em 30\/11/)).toBeTruthy()
    expect((screen.getByLabelText('Fechou em') as HTMLInputElement).value).toBe('2026-11-30')
  })
  it('as compras já contadas na fatura vêm ticadas e as da próxima, não', () => {
    montar()
    expect((screen.getByRole('checkbox', { name: /Mercado Alfa/ }) as HTMLInputElement).checked).toBe(true)
    expect((screen.getByRole('checkbox', { name: /Posto Beta/ }) as HTMLInputElement).checked).toBe(true)
    expect((screen.getByRole('checkbox', { name: /Loja Gama/ }) as HTMLInputElement).checked).toBe(false)
  })
  it('a soma e a diferença acompanham os tiques', async () => {
    montar()
    await userEvent.type(screen.getByLabelText('Total no app'), '1030')
    expect(screen.getByRole('status').textContent).toMatch(/Faltam R\$\s*30,00/)
    await userEvent.click(screen.getByRole('checkbox', { name: /Loja Gama/ }))
    expect(screen.getByRole('status').textContent).toMatch(/Confere com o app/)
    await userEvent.click(screen.getByRole('checkbox', { name: /Mercado Alfa/ }))
    expect(screen.getByRole('status').textContent).toMatch(/Faltam R\$\s*100,00/) // soma 930 contra 1.030 no app
  })
  it('avisa quando o Levia contou compra a mais', async () => {
    montar()
    await userEvent.type(screen.getByLabelText('Total no app'), '900')
    expect(screen.getByRole('status').textContent).toMatch(/Sobram R\$\s*100,00/)
    expect(screen.getByRole('status').textContent).toMatch(/fatura de janeiro/)
  })
  it('sem total digitado, pede o total', () => {
    montar()
    expect(screen.getByRole('status').textContent).toMatch(/Digite o total do app/)
  })
  it('confirmar envia o total, o dia e só as compras que mudaram', async () => {
    const acao = montar()
    await userEvent.type(screen.getByLabelText('Total no app'), '1.050,00')
    await userEvent.click(screen.getByRole('checkbox', { name: /Posto Beta/ })) // sai da fatura
    await userEvent.click(screen.getByRole('checkbox', { name: /Loja Gama/ })) // entra na fatura
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar fatura' }))
    expect(acao).toHaveBeenCalledWith({
      contaId: 'cartao-1',
      mes: '2026-12',
      total: '1.050,00',
      fechamento: '2026-11-30',
      trocas: [{ transacaoId: 'b', mes: '2027-01' }, { transacaoId: 'c', mes: '2026-12' }],
    })
    expect(refresh).toHaveBeenCalled()
  })
  it('sem mexer nos tiques, não envia nenhuma troca', async () => {
    const acao = montar()
    await userEvent.type(screen.getByLabelText('Total no app'), '1000')
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar fatura' }))
    expect(acao).toHaveBeenCalledWith(expect.objectContaining({ trocas: [] }))
  })
  it('permite corrigir o dia do fechamento', async () => {
    const acao = montar()
    await userEvent.type(screen.getByLabelText('Total no app'), '1000')
    await userEvent.clear(screen.getByLabelText('Fechou em'))
    await userEvent.type(screen.getByLabelText('Fechou em'), '2026-11-29')
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar fatura' }))
    expect(acao).toHaveBeenCalledWith(expect.objectContaining({ fechamento: '2026-11-29' }))
  })
  it('mostra o erro do servidor e mantém os tiques', async () => {
    const acao = vi.fn(async () => ({ ok: false as const, erro: 'Informe o total da fatura, como aparece no app (ex.: 3.402,86).' }))
    montar({ acao })
    await userEvent.click(screen.getByRole('checkbox', { name: /Loja Gama/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar fatura' }))
    expect(screen.getByRole('alert').textContent).toMatch(/Informe o total/)
    expect((screen.getByRole('checkbox', { name: /Loja Gama/ }) as HTMLInputElement).checked).toBe(true)
  })
  it('sem compras perto do fechamento, basta confirmar o total', () => {
    montar({ itens: [] })
    expect(screen.getByText(/Basta confirmar o total/)).toBeTruthy()
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
  })
})

describe('ConfirmarFatura: compra em dólar estimada', () => {
  const dolar = (cotacao: number | null, valor: number): ItemConfirmacao => ({ ...item('v', 'Loja Dólar', valor, '2026-11-26', '2026-12'), estimativa: { moeda: 'USD', original: 20, cotacao } })

  it('mostra o valor original e o "≈" no valor estimado', () => {
    montar({ itens: [dolar(5.95, 119), ITENS[0]], somaFatura: 219 })
    expect(screen.getByText(/Loja Dólar/).textContent).toContain('US$ 20,00')
    expect(screen.getByText(/≈/).textContent).toMatch(/119,00/)
  })
  it('sem cotação: avisa "sem cotação" em vez de um valor', () => {
    montar({ itens: [dolar(null, 0), ITENS[0]], somaFatura: 100 })
    expect(screen.getByText('sem cotação')).toBeTruthy()
  })
  it('com o total do app digitado, mostra a cotação que a fatura revela', async () => {
    montar({ itens: [dolar(null, 0), ITENS[0]], somaFatura: 100 })
    await userEvent.type(screen.getByLabelText('Total no app'), '219,49')
    expect(screen.getByText(/US\$ 20,00 = .*119,49 \(cotação 5,97, pela fatura\)/)).toBeTruthy()
  })
})
