import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PainelCartoes, type CartaoNaLista } from './PainelCartoes'
import type { ConferenciaFatura } from '@/lib/financas/fatura-exata'

const conf = (o: Partial<ConferenciaFatura>): ConferenciaFatura => ({ mes: '2026-12', totalApp: 1000, fechamento: '2026-11-30', vencimento: '2026-12-07', soma: 1000, diferenca: 0, situacao: 'confere', status: 'aberta', compras: [], vizinhas: [], ...o })
const cartoes: CartaoNaLista[] = [
  { id: 'k1', nome: 'Nubank', conferencia: conf({ totalApp: 2906.41, soma: 2906.41 }), limite: { limite: 6600, usado: 2906.41, disponivel: 3693.59 } },
  { id: 'k2', nome: 'Inter', conferencia: conf({ totalApp: 0, soma: 0 }), limite: null },
  { id: 'k3', nome: 'C6', conferencia: conf({ totalApp: 500, soma: 500, status: 'paga' }), limite: null },
]

describe('PainelCartoes', () => {
  it('lista um resumo por cartão, cada um levando à sua tela', () => {
    render(<PainelCartoes cartoes={cartoes} />)
    expect(screen.getByRole('link', { name: 'Abrir Nubank' }).getAttribute('href')).toBe('/contas/cartao/k1')
    expect(screen.getByRole('link', { name: 'Abrir Inter' }).getAttribute('href')).toBe('/contas/cartao/k2')
    expect(screen.getByRole('link', { name: 'Abrir C6' }).getAttribute('href')).toBe('/contas/cartao/k3')
  })
  it('o total do topo soma só as faturas ainda não pagas', () => {
    render(<PainelCartoes cartoes={cartoes} />)
    expect(screen.getByText('Faturas em aberto')).toBeTruthy()
    expect(screen.getAllByText(/2\.906,41/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/3\.406,41/)).toBeNull()
  })
  it('na lista, a fatura fechada e confirmada mostra a aberta separada', () => {
    const fechada: CartaoNaLista = { ...cartoes[0], conferencia: conf({ totalApp: 3402.86, soma: 3303.37, status: 'fechada', mes: '2026-12' }), limite: { limite: 8450, usado: 3472.86, disponivel: 4977.14 } }
    render(<PainelCartoes cartoes={[fechada]} />)
    expect(screen.getByText(/Fatura de janeiro \(aberta\)/)).toBeTruthy()
    expect(screen.getByText('Limite usado')).toBeTruthy()
  })
  it('avisa no cartão quando a fatura fechou e falta confirmar o total', () => {
    render(<PainelCartoes cartoes={[{ ...cartoes[0], confirmar: true }, cartoes[1]]} />)
    expect(screen.getAllByText(/A fatura fechou\. Toque para confirmar o total\./)).toHaveLength(1)
  })
  it('sem pendência, não mostra o aviso', () => {
    render(<PainelCartoes cartoes={cartoes} />)
    expect(screen.queryByText(/Toque para confirmar o total/)).toBeNull()
  })
  it('sem cartões, explica', () => {
    render(<PainelCartoes cartoes={[]} />)
    expect(screen.getByText(/Nenhum cartão conectado/)).toBeTruthy()
  })
  it('com o mês da lista, mostra a troca de mês', () => {
    render(<PainelCartoes cartoes={cartoes} mes={{ atual: '2026-12', hoje: '2026-12', limite: '2027-11' }} />)
    expect(screen.getByLabelText('Mês anterior').getAttribute('href')).toBe('/contas/cartao?mes=2026-11')
    expect(screen.getByLabelText('Próximo mês').getAttribute('href')).toBe('/contas/cartao?mes=2027-01')
  })
  it('num mês que já fechou, o topo soma todas as faturas daquele mês, inclusive as pagas', () => {
    render(<PainelCartoes cartoes={cartoes} modo="passada" mes={{ atual: '2026-11', hoje: '2026-12', limite: '2027-11' }} />)
    expect(screen.getByText('Faturas de novembro')).toBeTruthy()
    expect(screen.getAllByText(/3\.406,41/).length).toBeGreaterThan(0)
  })
  it('o toque leva o mês escolhido para a tela do cartão', () => {
    const c: CartaoNaLista[] = [{ ...cartoes[0], href: '/contas/cartao/k1?mes=2026-11' }]
    render(<PainelCartoes cartoes={c} modo="passada" mes={{ atual: '2026-11', hoje: '2026-12', limite: '2027-11' }} />)
    expect(screen.getByRole('link', { name: 'Abrir Nubank' }).getAttribute('href')).toBe('/contas/cartao/k1?mes=2026-11')
  })
  it('num mês futuro, mostra o já comprado e as parcelas, sem limite nem status', () => {
    const futuro: CartaoNaLista[] = [{ id: 'k1', nome: 'Nubank', conferencia: null, limite: null, previsto: { reais: 150, parcelas: 400 }, href: '/contas/cartao/k1?mes=2027-01' }]
    render(<PainelCartoes cartoes={futuro} modo="futura" mes={{ atual: '2027-01', hoje: '2026-12', limite: '2027-11' }} />)
    expect(screen.getByText('Já comprometido em janeiro')).toBeTruthy()
    expect(screen.getAllByText(/550,00/).length).toBeGreaterThan(0)
    expect(screen.queryByText('Ver parcelas')).toBeNull()
    expect(screen.getByRole('link', { name: 'Abrir Nubank' }).getAttribute('href')).toBe('/contas/cartao/k1?mes=2027-01')
    expect(screen.queryByText('Aberta')).toBeNull()
  })
})

describe('PainelCartoes: atalhos no ⋮', () => {
  it('o ⋮ leva às datas do cartão, à conferência da fatura e à importação', async () => {
    const u = userEvent.setup()
    render(<PainelCartoes cartoes={cartoes} />)
    expect(screen.queryByRole('region', { name: 'Cuidar do cartão' })).toBeNull()
    await u.click(screen.getByRole('button', { name: 'Mais ações' }))
    const menu = within(screen.getByRole('dialog', { name: 'Mais ações' }))
    expect(menu.getByRole('link', { name: /^Lançar gasto ou entrada à mão/ }).getAttribute('href')).toBe('/contas/lancamento')
    expect(menu.getByRole('link', { name: /^Cartão: fechamento e vencimento/ }).getAttribute('href')).toBe('/contas/configuracoes/cartao')
    expect(menu.getByRole('link', { name: /^Conferir fatura com o app/ }).getAttribute('href')).toBe('/contas/configuracoes/conferir-fatura')
    expect(menu.getByRole('link', { name: /^Importar extratos/ }).getAttribute('href')).toBe('/contas/importar')
  })
  it('o ⋮ aparece mesmo sem cartão conectado', async () => {
    const u = userEvent.setup()
    render(<PainelCartoes cartoes={[]} />)
    await u.click(screen.getByRole('button', { name: 'Mais ações' }))
    expect(within(screen.getByRole('dialog', { name: 'Mais ações' })).getByRole('link', { name: /^Importar extratos/ })).toBeTruthy()
  })
})
