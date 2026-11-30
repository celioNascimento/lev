import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PlanoMensal } from './PlanoMensal'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }))
vi.mock('@/app/projetos/acoes', () => ({ salvarNotaMesAcao: vi.fn() }))

const plano = [
  { mes: '2026-12', total: 1000, itens: [{ nome: 'Pintura', valor: 1000 }], nota: 'Pintar a sala' },
  { mes: '2027-01', total: 0, itens: [], nota: 'Só pesquisar' },
]
const acoes = () => ({ salvarNota: vi.fn(async () => ({ ok: true as const })) })

describe('PlanoMensal', () => {
  it('mostra um cartão por mês, destaca o mês atual e traz a nota escrita', () => {
    render(<PlanoMensal projetoId="p1" plano={plano} mesAtual="2026-12" acoes={acoes()} />)
    expect(screen.getByText('Dezembro de 2026')).toBeTruthy()
    expect(screen.getByText('Este mês')).toBeTruthy()
    expect(screen.getByText('Pintura')).toBeTruthy()
    expect((screen.getByLabelText('O que fazer em Dezembro de 2026') as HTMLTextAreaElement).value).toBe('Pintar a sala')
    expect((screen.getByLabelText('O que fazer em Janeiro de 2027') as HTMLTextAreaElement).value).toBe('Só pesquisar')
  })

  it('salva a nota do mês escolhido', async () => {
    const a = acoes()
    render(<PlanoMensal projetoId="p1" plano={plano} mesAtual="2026-12" acoes={a} />)
    fireEvent.change(screen.getByLabelText('O que fazer em Janeiro de 2027'), { target: { value: 'Comprar o piso' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nota de Janeiro de 2027' }))
    await waitFor(() => expect(a.salvarNota).toHaveBeenCalledWith({ projetoId: 'p1', mes: '2027-01', nota: 'Comprar o piso' }))
  })

  it('"Adicionar mês" cria um cartão novo em ordem; mês repetido é recusado', () => {
    render(<PlanoMensal projetoId="p1" plano={plano} mesAtual="2026-12" acoes={acoes()} />)
    fireEvent.change(screen.getByLabelText('Mês'), { target: { value: '2027-03' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar mês' }))
    const titulos = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(titulos[titulos.length - 1]).toBe('Março de 2027')
    fireEvent.change(screen.getByLabelText('Mês'), { target: { value: '2027-03' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar mês' }))
    expect(within(screen.getByRole('region', { name: 'Plano por mês' })).getByRole('alert').textContent).toMatch(/já está no plano/)
  })

  it('sem meses, explica o que fazer', () => {
    render(<PlanoMensal projetoId="p1" plano={[]} mesAtual="2026-12" acoes={acoes()} />)
    expect(screen.getByText(/Nenhum mês ainda/)).toBeTruthy()
  })
})
