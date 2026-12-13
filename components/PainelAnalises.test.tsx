import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PainelAnalises, rotuloDaVariacao } from './PainelAnalises'
import { montarAnalise, type Analise } from '@/lib/analises/analise'

const f = (grupo: string, total: number) => ({ grupo, sub: null, total })

const analise: Analise = montarAnalise({
  hoje: '2026-12-13',
  tetos: [{ grupo: 'Mercado', sub: null, teto: 800, gasto: 900 }],
  atual: [f('Mercado', 720), f('Lazer', 100), f('Viagem', 300)],
  anterior: [f('Mercado', 600), f('Lazer', 400)],
  contas: [
    { nome: 'Luz', valor: 100, vencimento: '2026-12-10', situacao: 'atrasada' },
    { nome: 'Água', valor: 80.5, vencimento: '2026-12-15', situacao: 'a-vencer' },
  ],
  agenda: [{ tipo: 'compromisso', titulo: 'Dentista', dia: '2026-12-14', hora: '09:00' }],
  sobraDoMes: -50,
})

describe('PainelAnalises', () => {
  it('mostra o título, o dia e até onde o mês foi comparado', () => {
    render(<PainelAnalises analise={analise} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Análises' })).toBeTruthy()
    expect(screen.getByText(/Hoje, 13\/12\. O mês é comparado com novembro até o dia 13\./)).toBeTruthy()
  })

  it('tem as quatro seções, com as frases primeiro', () => {
    render(<PainelAnalises analise={analise} />)
    const nomes = screen.getAllByRole('region').map((r) => r.getAttribute('aria-label')).filter((n) => n !== 'Análises')
    expect(nomes).toEqual(['Em poucas palavras', 'Pontos de atenção', 'Mês contra mês', 'Próximos 7 dias'])
  })

  it('pontos de atenção: urgentes marcados com a palavra, não só com cor', () => {
    render(<PainelAnalises analise={analise} />)
    const secao = within(screen.getByRole('region', { name: 'Pontos de atenção' }))
    expect(secao.getByText('A sobra do mês está negativa')).toBeTruthy()
    expect(secao.getByText('Luz: atrasada')).toBeTruthy()
    expect(secao.getByText('Mercado: passou do teto')).toBeTruthy()
    expect(secao.getAllByText('Urgente')).toHaveLength(3)
  })

  it('comparativo: sinal escrito, valores dos dois meses e "novo" para categoria sem gasto antes', () => {
    render(<PainelAnalises analise={analise} />)
    const secao = within(screen.getByRole('region', { name: 'Mês contra mês' }))
    const linhas = secao.getAllByRole('listitem').map((l) => l.textContent ?? '')
    const mercado = linhas.find((l) => l.startsWith('Mercado')) ?? ''
    expect(mercado).toContain('R$ 720,00 agora')
    expect(mercado).toContain('R$ 600,00 em novembro')
    expect(mercado).toContain('+ 20%')
    expect(mercado).toContain('+ R$ 120,00')
    expect(linhas.find((l) => l.startsWith('Lazer'))).toContain('− 75%')
    expect(linhas.find((l) => l.startsWith('Viagem'))).toContain('novo')
  })

  it('próximos dias: data curta, tipo, hora e valor da conta', () => {
    render(<PainelAnalises analise={analise} />)
    const itens = within(screen.getByRole('region', { name: 'Próximos 7 dias' })).getAllByRole('listitem').map((l) => l.textContent ?? '')
    expect(itens[0]).toContain('14/12')
    expect(itens[0]).toContain('Compromisso · 09:00')
    expect(itens[1]).toContain('15/12')
    expect(itens[1]).toContain('Conta a pagar')
    expect(itens[1]).toContain('R$ 80,50')
  })

  it('sem nada: cada seção explica que está tranquilo, sem lista vazia', () => {
    const vazia = montarAnalise({ hoje: '2026-12-13', tetos: [], atual: [], anterior: [], contas: [], agenda: [], sobraDoMes: 0 })
    render(<PainelAnalises analise={vazia} />)
    expect(screen.getByText(/Nada pedindo atenção agora/)).toBeTruthy()
    expect(screen.getByText(/Ainda não há gasto neste mês nem no anterior/)).toBeTruthy()
    expect(screen.getByText(/Nenhuma conta a vencer nem compromisso nesta semana/)).toBeTruthy()
  })

  it('não traz formulário nem botão de gravar: a tela só mostra', () => {
    render(<PainelAnalises analise={analise} />)
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button', { name: /salvar|gravar|enviar/i })).toBeNull()
  })
})

describe('rotuloDaVariacao', () => {
  it('sinal escrito, igual e novo', () => {
    expect(rotuloDaVariacao({ variacaoPercentual: 20, diferenca: 10 })).toBe('+ 20%')
    expect(rotuloDaVariacao({ variacaoPercentual: -66.7, diferenca: -10 })).toBe('− 67%')
    expect(rotuloDaVariacao({ variacaoPercentual: 0, diferenca: 0 })).toBe('igual')
    expect(rotuloDaVariacao({ variacaoPercentual: null, diferenca: 30 })).toBe('novo')
  })
})
