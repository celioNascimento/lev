import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { GastosDoProjeto } from './GastosDoProjeto'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/app/projetos/acoes', () => ({ marcarGastoProjetoAcao: vi.fn(), desmarcarGastoProjetoAcao: vi.fn() }))

const projeto = { id: 'p1', nome: 'Reforma', itens: [{ id: 'i1', nome: 'Piso' }, { id: 'i2', nome: 'Tinta' }] }
const gastos = {
  total: 480.5,
  porItem: { i1: 350.5 },
  semItem: 130,
  porMes: [{ mes: '2026-11', valor: 480.5 }],
  compras: [
    { id: 't1', descricao: 'Loja Piso', data: '2026-11-05T15:00:00.000Z', mes: '2026-11', valor: 350.5, itemId: 'i1', grupo: 'Casa', parcelada: false },
    { id: 't2', descricao: 'Ferragens', data: '2026-11-07T15:00:00.000Z', mes: '2026-11', valor: 130, itemId: null, grupo: 'Casa', parcelada: false },
  ],
}
const comparativo = {
  linhas: [
    { id: 'i1', nome: 'Piso', previsto: 300, gasto: 350.5, falta: -50.5 },
    { id: 'i2', nome: 'Tinta', previsto: 100, gasto: 0, falta: 100 },
  ],
  semItem: 130, previsto: 400, gasto: 480.5, falta: -80.5,
}

describe('GastosDoProjeto', () => {
  it('mostra previsto e gasto por item, avisando quando passou e quanto falta', () => {
    render(<GastosDoProjeto projeto={projeto} gastos={gastos} comparativo={comparativo} avulsas={[]} />)
    const itens = within(screen.getByRole('list', { name: 'Previsto e gasto por item' }))
    expect(itens.getByText(/passou/).textContent).toMatch(/50,50/)
    expect(itens.getByText(/faltam/).textContent).toMatch(/100,00/)
    expect(screen.getByText(/Sem item:/).textContent).toMatch(/130,00/)
  })
  it('lista as compras marcadas com o item de cada uma', () => {
    render(<GastosDoProjeto projeto={projeto} gastos={gastos} comparativo={comparativo} avulsas={[]} />)
    const lista = within(screen.getByRole('list', { name: 'Compras marcadas' }))
    expect(lista.getByText('Loja Piso')).toBeTruthy()
    expect(lista.getByText(/· Piso$/)).toBeTruthy()
    expect(lista.getByText(/sem item/)).toBeTruthy()
  })
  it('sem compras marcadas, avisa', () => {
    render(<GastosDoProjeto projeto={projeto} gastos={{ total: 0, porItem: {}, semItem: 0, porMes: [], compras: [] }} comparativo={{ ...comparativo, gasto: 0, semItem: 0 }} avulsas={[]} />)
    expect(screen.getByText('Nenhuma compra marcada ainda.')).toBeTruthy()
  })
  it('"Adicionar compra" oferece as compras recentes fora de projetos', () => {
    render(<GastosDoProjeto projeto={projeto} gastos={gastos} comparativo={comparativo} avulsas={[{ id: 't9', descricao: 'Mercado', data: '2026-11-20T15:00:00.000Z', valor: 80, parcelada: false }]} />)
    const lista = within(screen.getByRole('list', { name: 'Compras recentes' }))
    expect(lista.getByText('Mercado')).toBeTruthy()
    expect(lista.getByRole('button', { name: /É de um projeto\?/ })).toBeTruthy()
  })
})
