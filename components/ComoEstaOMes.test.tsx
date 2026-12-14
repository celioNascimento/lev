import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ComoEstaOMes } from './ComoEstaOMes'
import type { BlocoDoMes } from '@/lib/home/mes-bloco'

vi.mock('next/link', () => ({ default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => <a href={href} {...r}>{children}</a> }))

const base: BlocoDoMes = {
  mes: '2026-12',
  entrou: 4500,
  gastou: 2648.61,
  sobrou: 1851.39,
  grupos: [
    { grupo: 'Casa e contas', total: 807.3, pct: 30 },
    { grupo: 'Saúde', total: 465.89, pct: 18 },
    { grupo: 'Mercado', total: 369, pct: 14 },
  ],
  maisGrupos: 8,
  meses: [
    { mes: '2026-10', sobrou: 900 },
    { mes: '2026-11', sobrou: -300 },
    { mes: '2026-12', sobrou: 1851.39 },
  ],
}

describe('ComoEstaOMes', () => {
  it('mostra o número grande, o que entrou e o que saiu', () => {
    render(<ComoEstaOMes dados={base} />)
    expect(screen.getByRole('region', { name: 'Como está dezembro' })).toBeTruthy()
    expect(screen.getByText(/Como está dezembro · sobrou/)).toBeTruthy()
    expect(screen.getByText('R$ 1.851,39')).toBeTruthy()
    expect(screen.getByText('R$ 4.500,00')).toBeTruthy()
    expect(screen.getByText('R$ 2.648,61')).toBeTruthy()
  })

  it('lista as categorias com a porcentagem e leva à aba Mês', () => {
    render(<ComoEstaOMes dados={base} />)
    expect(screen.getByText('Casa e contas')).toBeTruthy()
    expect(screen.getByText('30%')).toBeTruthy()
    expect(screen.getByText('R$ 807,30')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ver mais 8 grupos' }).getAttribute('href')).toBe('/contas')
  })

  it('descreve o gráfico em texto, com o mês que faltou', () => {
    render(<ComoEstaOMes dados={base} />)
    const grafico = screen.getByRole('img')
    expect(grafico.getAttribute('aria-label')).toContain('novembro: faltou R$ 300,00')
    expect(grafico.getAttribute('aria-label')).toContain('dezembro: sobrou R$ 1.851,39')
  })

  it('quando faltou dinheiro, diz "faltou" e mostra o valor sem sinal', () => {
    render(<ComoEstaOMes dados={{ ...base, sobrou: -250.5, meses: [] }} />)
    expect(screen.getByText(/Como está dezembro · faltou/)).toBeTruthy()
    expect(screen.getByText('R$ 250,50')).toBeTruthy()
  })

  it('sem meses suficientes, não desenha o gráfico; sem categorias, não desenha a lista', () => {
    render(<ComoEstaOMes dados={{ ...base, meses: [], grupos: [], maisGrupos: 0 }} />)
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.queryByRole('list')).toBeNull()
    expect(screen.getByRole('link', { name: 'Ver o mês completo' })).toBeTruthy()
  })
})
