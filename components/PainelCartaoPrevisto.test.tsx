import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PainelCartaoPrevisto } from './PainelCartaoPrevisto'
import type { Previsao } from '@/lib/financas/previsao'

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))

describe('PainelCartaoPrevisto', () => {
  it('topo em trio: Já comprado · Total (centro, em destaque) · Parcelas', () => {
    const previsao = { totalReais: 130, totalParcelas: 70, parcelas: [] } as unknown as Previsao
    render(<PainelCartaoPrevisto previsao={previsao} mes="2027-01" mesAtual="2026-12" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Fatura prevista' })).toBeTruthy()
    expect(screen.getByText('Total').nextElementSibling?.className).toContain('text-xl')
    expect(screen.getByText('Total').nextElementSibling?.textContent).toMatch(/200,00/)
    expect(screen.getByText('Já comprado').nextElementSibling?.textContent).toMatch(/130,00/)
    expect(screen.getByText('Parcelas').nextElementSibling?.textContent).toMatch(/70,00/)
  })
})
