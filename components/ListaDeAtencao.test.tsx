import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import type { ItemAtencao } from '@/lib/home/atencao'
import { ListaDeAtencao } from './ListaDeAtencao'

afterEach(cleanup)

const HOJE = '2026-12-04'
const item = (n: number, dia = HOJE): ItemAtencao => ({ id: `i${n}`, fonte: 'conta', titulo: `Item ${n}`, detalhe: 'detalhe', dia, hora: null, dependeDela: false, href: '/contas/pagar', icone: 'contas' })

describe('ListaDeAtencao', () => {
  it('sem nada, diz que está tudo em dia', () => {
    render(<ListaDeAtencao itens={[]} hoje={HOJE} />)
    expect(screen.getByText('Tudo em dia')).toBeTruthy()
  })

  it('mostra Hoje e Esta semana e não esconde o que cabe no limite', () => {
    render(<ListaDeAtencao itens={[item(1), item(2, '2026-12-06')]} hoje={HOJE} />)
    expect(screen.getByRole('region', { name: 'Hoje' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Esta semana' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /ver tudo/i })).toBeNull()
  })

  it('mostra 5 e abre o resto em "Ver tudo"', async () => {
    render(<ListaDeAtencao itens={[1, 2, 3, 4, 5, 6, 7].map((n) => item(n))} hoje={HOJE} />)
    expect(screen.queryByText('Item 6')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Ver tudo (mais 2)' }))
    expect(screen.getByText('Item 7')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Ver menos' }))
    expect(screen.queryByText('Item 6')).toBeNull()
  })

  it('a linha leva à tela da fonte', () => {
    render(<ListaDeAtencao itens={[item(1)]} hoje={HOJE} />)
    expect(screen.getByRole('link', { name: /Item 1/ }).getAttribute('href')).toBe('/contas/pagar')
  })
})
