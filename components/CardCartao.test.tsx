import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/app/contas/acoes', () => ({
  salvarFaturaMesAcao: vi.fn(),
  apagarFaturaMesAcao: vi.fn(),
  colocarCompraNaFaturaAcao: vi.fn(),
  voltarCompraAoPadraoAcao: vi.fn(),
  marcarFaturaPagaAcao: vi.fn(),
  desmarcarFaturaPagaAcao: vi.fn(),
}))

import type { ConferenciaFatura } from '@/lib/financas/fatura-exata'
import { CardCartao } from './CardCartao'
import { FaixaFaturas } from './FaixaFaturas'
import { ConferenciaCompras } from './ConferenciaCompras'
import { FormTotalFatura } from './FormTotalFatura'

const item = (o: Partial<{ id: string; dia: string; descricao: string; valor: number; ajustada: boolean; fechaDiferenca: boolean; mesFatura: string }> = {}) => ({
  id: 'c1', mesFatura: '2026-12', dia: '2026-11-20', descricao: 'LOJA X', valor: 100, ajustada: false, fechaDiferenca: false, ...o,
})
const base: ConferenciaFatura = {
  mes: '2026-12', totalApp: 3402.86, fechamento: '2026-11-30', vencimento: '2026-12-07', soma: 2713.33, diferenca: 689.53,
  situacao: 'falta', status: 'aberta', compras: [item()], vizinhas: [item({ id: 'v1', dia: '2026-12-01', descricao: 'PERTO', valor: 689.53, fechaDiferenca: true })],
}

describe('CardCartao', () => {
  const limite = { limite: 8450, usado: 5255.96, disponivel: 3194.04 }
  const cartao = (c: ConferenciaFatura, digitada: { total: number; fechamento: string | null; vencimento: string | null } | null = null, l: typeof limite | null = limite, banco: number | null = 3405.96) => (
    <CardCartao nome="Nubank" conferencia={c} contaId="c" digitada={digitada} sugestaoPluggy={banco} limite={l} />
  )
  it('mostra limite, barra, datas, fatura e status, sem textos de apoio', () => {
    render(cartao(base, { total: 3402.86, fechamento: null, vencimento: null }))
    expect(screen.getByRole('img', { name: '62% do limite usado' })).toBeTruthy()
    expect(screen.getByText('Aberta')).toBeTruthy()
    expect(screen.getByText(/3\.402,86/, { selector: 'span.text-2xl' })).toBeTruthy()
    expect(screen.getByText('Limite usado')).toBeTruthy()
    expect(screen.queryByText(/Faltam/)).toBeNull()
    expect(screen.queryByText(/% do limite$/)).toBeNull()
    expect(screen.getByText('Fecha a diferença')).toBeTruthy()
  })
  it('sem limite, não desenha a barra', () => {
    render(cartao(base, null, null))
    expect(screen.queryByRole('img')).toBeNull()
  })
  it('sem total digitado nem valor do banco, mostra a soma das compras', () => {
    render(cartao({ ...base, totalApp: null, diferenca: null, situacao: 'sem_total' }, null, limite, null))
    expect(screen.getByText(/2\.713,33/, { selector: 'span.text-2xl' })).toBeTruthy()
  })
  it('sem total digitado, mostra o valor do banco', () => {
    render(cartao({ ...base, totalApp: null, diferenca: null, situacao: 'sem_total' }))
    expect(screen.getByText(/3\.405,96/, { selector: 'span.text-2xl' })).toBeTruthy()
    expect(screen.queryByText(/Valor informado pelo banco/)).toBeNull()
  })
  it('com a fatura fechada e confirmada, mostra a aberta separada: limite usado menos a fechada', () => {
    const fechada: ConferenciaFatura = { ...base, status: 'fechada' }
    render(cartao(fechada, { total: 3402.86, fechamento: null, vencimento: null }, { limite: 8450, usado: 3472.86, disponivel: 4977.14 }))
    expect(screen.getByText(/Fatura de janeiro \(aberta\)/)).toBeTruthy()
    expect(screen.getByText(/70,00/, { selector: 'span.text-xl' })).toBeTruthy()
  })
  it('sem total confirmado ou com a fatura ainda aberta, não mostra a aberta separada', () => {
    render(cartao({ ...base, status: 'fechada', totalApp: null, diferenca: null, situacao: 'sem_total' }))
    expect(screen.queryByText(/\(aberta\)/)).toBeNull()
  })
  it('quando confere e está paga, mostra o status Paga', () => {
    render(cartao({ ...base, soma: 3402.86, diferenca: 0, situacao: 'confere', status: 'paga' }))
    expect(screen.getByText('Paga')).toBeTruthy()
  })
})

describe('FaixaFaturas', () => {
  it('lista as faturas com valor e status e marca a aberta na tela', () => {
    render(<FaixaFaturas ativo="2026-12" faturas={[{ mes: '2026-11', valor: 2587.67, status: 'paga' }, { mes: '2026-12', valor: 3402.86, status: 'aberta' }]} />)
    const atual = screen.getByRole('link', { name: /dezembro/ })
    expect(atual.getAttribute('href')).toBe('/contas/cartao?mes=2026-12')
    expect(atual.getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('link', { name: /novembro/ }).textContent).toMatch(/Paga/)
  })
  it('sem faturas, não aparece', () => {
    const { container } = render(<FaixaFaturas ativo="2026-12" faturas={[]} />)
    expect(container.textContent).toBe('')
  })
})

describe('FormTotalFatura', () => {
  it('salva o total digitado com as datas', async () => {
    const salvar = vi.fn(async () => ({ ok: true as const }))
    render(<FormTotalFatura contaId="c" mes="2026-12" atual={null} sugestaoPluggy={null} acoes={{ salvar, apagar: vi.fn() }} />)
    await userEvent.type(screen.getByLabelText('Total da fatura no app do cartão'), '3402,86')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar total' }))
    expect(salvar).toHaveBeenCalledWith({ contaId: 'c', mes: '2026-12', total: '3402,86', fechamento: '', vencimento: '' })
  })
  it('usa o valor do Pluggy só quando a pessoa toca', async () => {
    const salvar = vi.fn(async () => ({ ok: true as const }))
    render(<FormTotalFatura contaId="c" mes="2026-12" atual={null} sugestaoPluggy={3405.96} acoes={{ salvar, apagar: vi.fn() }} />)
    expect((screen.getByLabelText('Total da fatura no app do cartão') as HTMLInputElement).value).toBe('')
    await userEvent.click(screen.getByRole('button', { name: 'Usar este valor' }))
    expect((screen.getByLabelText('Total da fatura no app do cartão') as HTMLInputElement).value).toBe('3405,96')
    expect(salvar).not.toHaveBeenCalled()
  })
  it('apaga o total salvo e mostra erro', async () => {
    const apagar = vi.fn(async () => ({ ok: false as const, erro: 'Sem acesso.' }))
    render(<FormTotalFatura contaId="c" mes="2026-12" atual={{ total: 10, fechamento: null, vencimento: null }} sugestaoPluggy={null} acoes={{ salvar: vi.fn(), apagar }} />)
    await userEvent.click(screen.getByRole('button', { name: 'Apagar total' }))
    expect(apagar).toHaveBeenCalledWith({ contaId: 'c', mes: '2026-12' })
    expect((await screen.findByRole('alert')).textContent).toBe('Sem acesso.')
  })
})

describe('ConferenciaCompras', () => {
  it('manda uma compra para a fatura vizinha', async () => {
    const colocar = vi.fn(async () => ({ ok: true as const }))
    render(<ConferenciaCompras mes="2026-12" compras={[item()]} vizinhas={[]} acoes={{ colocar, voltar: vi.fn() }} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mandar para novembro' }))
    expect(colocar).toHaveBeenCalledWith({ transacaoId: 'c1', mes: '2026-11' })
  })
  it('traz compra de outra fatura e volta ao padrão', async () => {
    const colocar = vi.fn(async () => ({ ok: true as const }))
    const voltar = vi.fn(async () => ({ ok: true as const }))
    render(<ConferenciaCompras mes="2026-12" compras={[]} vizinhas={[item({ id: 'v1', ajustada: true })]} acoes={{ colocar, voltar }} />)
    await userEvent.click(screen.getByRole('button', { name: 'Trazer para dezembro' }))
    expect(colocar).toHaveBeenCalledWith({ transacaoId: 'v1', mes: '2026-12' })
    await userEvent.click(screen.getByRole('button', { name: 'Voltar ao padrão' }))
    expect(voltar).toHaveBeenCalledWith({ transacaoId: 'v1' })
  })
})
