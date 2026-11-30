import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Alerta } from '@/lib/financas/conferencia'
import { CardConferencia } from './CardConferencia'

const alerta: Alerta = {
  chave: 'duplicada:x', tipo: 'duplicada', titulo: 'Possível lançamento repetido', motivo: '2 lançamentos iguais no mesmo dia.',
  itens: [{ id: 'a', descricao: 'Viacampo', valor: -50, dia: '2026-11-10', contaTipo: 'CREDIT' }, { id: 'b', descricao: 'Viacampo', valor: -50, dia: '2026-11-10', contaTipo: 'CREDIT' }],
}

describe('CardConferencia', () => {
  it('sem alertas, diz que está tudo certo', () => {
    render(<CardConferencia alertas={[]} />)
    expect(screen.getByText(/Nada estranho/)).toBeTruthy()
  })
  it('mostra a hora de cada lançamento quando existe', () => {
    const comHora: Alerta = { ...alerta, itens: alerta.itens.map((i, k) => ({ ...i, hora: k === 0 ? '16:06' : '17:23' })) }
    render(<CardConferencia alertas={[comHora]} />)
    expect(screen.getByText(/10\/11 16:06 · Viacampo/)).toBeTruthy()
    expect(screen.getByText(/10\/11 17:23 · Viacampo/)).toBeTruthy()
  })
  it('com alertas, mostra título, motivo, linhas e como sair da lista', () => {
    render(<CardConferencia alertas={[alerta]} />)
    expect(screen.getByText('1 lançamento merece uma olhada.', { exact: false })).toBeTruthy()
    expect(screen.getByText('Possível lançamento repetido')).toBeTruthy()
    expect(screen.getAllByText(/10\/11 · Viacampo/)).toHaveLength(2)
    expect(screen.getByText(/escreva uma observação/)).toBeTruthy()
  })
})
