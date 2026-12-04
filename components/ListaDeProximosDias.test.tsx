import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import type { ItemAtencao } from '@/lib/home/atencao'
import { ListaDeProximosDias } from './ListaDeProximosDias'

afterEach(cleanup)

const HOJE = '2026-12-04'
const item = (n: number, dia = '2026-12-06'): ItemAtencao => ({ id: `i${n}`, fonte: 'conta', titulo: `Item ${n}`, detalhe: 'detalhe', dia, hora: null, dependeDela: false, agora: false, href: '/contas/pagar', icone: 'contas' })

describe('ListaDeProximosDias', () => {
  it('sem nada, diz que não há nada marcado', () => {
    render(<ListaDeProximosDias itens={[]} hoje={HOJE} />)
    expect(screen.getByText('Nada marcado')).toBeTruthy()
  })

  it('mostra os itens num card "Próximos dias"', () => {
    render(<ListaDeProximosDias itens={[item(1), item(2, '2026-12-08')]} hoje={HOJE} />)
    expect(screen.getByRole('region', { name: 'Próximos dias' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /ver tudo/i })).toBeNull()
  })

  it('mostra 5 e abre o resto em "Ver tudo"', async () => {
    render(<ListaDeProximosDias itens={[1, 2, 3, 4, 5, 6, 7].map((n) => item(n))} hoje={HOJE} />)
    expect(screen.queryByText('Item 6')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Ver tudo (mais 2)' }))
    expect(screen.getByText('Item 7')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Ver menos' }))
    expect(screen.queryByText('Item 6')).toBeNull()
  })

  it('a linha leva à tela da fonte', () => {
    render(<ListaDeProximosDias itens={[item(1)]} hoje={HOJE} />)
    expect(screen.getByRole('link', { name: /Item 1/ }).getAttribute('href')).toBe('/contas/pagar')
  })
})
