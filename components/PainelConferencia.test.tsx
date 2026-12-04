import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Alerta } from '@/lib/financas/conferencia'
import { PainelConferencia } from './PainelConferencia'

const alerta: Alerta = {
  chave: 'duplicada:x', tipo: 'duplicada', titulo: 'Possível lançamento repetido', motivo: '2 lançamentos iguais no mesmo dia.',
  itens: [{ id: 'a', descricao: 'Viacampo', valor: -50, dia: '2026-11-10', contaTipo: 'CREDIT' }, { id: 'b', descricao: 'Viacampo', valor: -50, dia: '2026-11-10', contaTipo: 'CREDIT' }],
}

describe('PainelConferencia', () => {
  it('tem título, volta para a Saúde e mostra os alertas', () => {
    render(<PainelConferencia alertas={[alerta]} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Conferência' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Voltar para Saúde financeira' }).getAttribute('href')).toBe('/contas/saude')
    expect(screen.getByText('Possível lançamento repetido')).toBeTruthy()
  })
  it('sem alertas, diz que está tudo certo', () => {
    render(<PainelConferencia alertas={[]} />)
    expect(screen.getByText(/Nada estranho/)).toBeTruthy()
  })
})
