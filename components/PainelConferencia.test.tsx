import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))
vi.mock('@/app/contas/acoes', () => ({ previaParAcao: vi.fn(), consolidarParAcao: vi.fn(), recusarParAcao: vi.fn() }))

import type { ParSuspeito } from '@/lib/financas/pares-manual-banco'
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
  it('mostra o cartão "Parece duplicado" só quando há pares à mão × banco', () => {
    const par: ParSuspeito = {
      chave: 'm1', ambiguo: false,
      manual: { id: 'm1', descricao: 'Padaria', dia: '2026-12-10', valor: 42.5, contaId: null, direcao: 'saida' },
      candidatos: [{ id: 'b1', descricao: 'PADARIA', dia: '2026-12-12', valor: 42.5, contaId: null, mesmaConta: false, dias: 2, compartilhado: false, conflitos: [] }],
    }
    const { unmount } = render(<PainelConferencia alertas={[]} pares={[par]} />)
    expect(screen.getByRole('heading', { name: 'Parece duplicado' })).toBeTruthy()
    unmount()
    render(<PainelConferencia alertas={[]} />)
    expect(screen.queryByRole('heading', { name: 'Parece duplicado' })).toBeNull()
  })
})
