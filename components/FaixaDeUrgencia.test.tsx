import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import type { ItemAtencao } from '@/lib/home/atencao'
import { FaixaDeUrgencia } from './FaixaDeUrgencia'

afterEach(cleanup)

const HOJE = '2026-12-04'
const item = (id: string, dia: string, o: Partial<ItemAtencao> = {}): ItemAtencao => ({ id, fonte: 'conta', titulo: id, detalhe: 'detalhe', dia, hora: null, dependeDela: true, agora: false, href: '/contas/pagar', icone: 'contas', ...o })

describe('FaixaDeUrgencia', () => {
  it('sem urgência, não aparece', () => {
    const { container } = render(<FaixaDeUrgencia urgentes={[]} hoje={HOJE} />)
    expect(container.firstChild).toBeNull()
  })

  it('fechada, é um resumo com a contagem por tipo; a lista não aparece', () => {
    render(<FaixaDeUrgencia urgentes={[item('Luz', '2026-12-01'), item('Água', HOJE), item('Escola', '2026-12-08', { agora: true })]} hoje={HOJE} />)
    expect(screen.getByText('3 coisas pedem atenção')).toBeTruthy()
    expect(screen.getByText('1 atrasada · 1 para hoje · 1 para responder')).toBeTruthy()
    expect(screen.queryByRole('link')).toBeNull()
    expect((screen.getByRole('button', { name: /3 coisas pedem atenção/ })).getAttribute('aria-expanded')).toBe('false')
  })

  it('ao tocar, abre a lista (atrasado e hoje em "Hoje", resposta em "Para responder") e toca de novo fecha', async () => {
    render(<FaixaDeUrgencia urgentes={[item('Luz', '2026-12-01'), item('Escola', '2026-12-08', { agora: true, href: '/quadro' })]} hoje={HOJE} />)
    await userEvent.click(screen.getByRole('button', { name: /2 coisas pedem atenção/ }))
    expect(screen.getByRole('region', { name: 'Hoje' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Para responder' })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Escola/ }).getAttribute('href')).toBe('/quadro')
    await userEvent.click(screen.getByRole('button', { name: /2 coisas pedem atenção/ }))
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('usa o singular com um item só', () => {
    render(<FaixaDeUrgencia urgentes={[item('Luz', HOJE)]} hoje={HOJE} />)
    expect(screen.getByText('1 coisa pede atenção')).toBeTruthy()
  })
})
