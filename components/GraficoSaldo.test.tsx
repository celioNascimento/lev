import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GraficoSaldo } from './GraficoSaldo'
import { PainelMes } from './PainelMes'
import { PainelPrevisao } from './PainelPrevisao'
import { montarPainel } from '@/lib/financas/painel'
import { resumoCaixa } from '@/lib/financas/caixa'
import type { Previsao } from '@/lib/financas/previsao'
import type { SerieSaldo } from '@/lib/financas/serie-saldo'

const real: SerieSaldo = { diasNoMes: 30, reais: [{ dia: 0, saldo: 457.94 }, { dia: 10, saldo: 2000 }, { dia: 22, saldo: 4882.67 }], previstos: [{ dia: 22, saldo: 4882.67 }, { dia: 30, saldo: 1863.65 }] }

describe('GraficoSaldo', () => {
  it('descreve o gráfico para leitor de tela, com o começo e o fim', () => {
    render(<GraficoSaldo serie={real} mes="2026-11" />)
    const img = screen.getByRole('img')
    expect(img.getAttribute('aria-label')).toMatch(/457,94 no começo a .*1\.863,65 \(previsto\) no fim/)
    expect(screen.getByText('1 nov')).toBeTruthy()
    expect(screen.getByText('30 nov')).toBeTruthy()
  })

  it('linha cheia + tracejada + ponto de hoje; mês futuro só tem a tracejada e nenhum ponto', () => {
    const { container, unmount } = render(<GraficoSaldo serie={real} mes="2026-11" />)
    expect(container.querySelectorAll('path[stroke-dasharray]')).toHaveLength(1)
    expect(container.querySelectorAll('circle')).toHaveLength(2) // o ponto de hoje e o halo dele
    unmount()
    const futura = render(<GraficoSaldo serie={{ diasNoMes: 31, reais: [], previstos: [{ dia: 0, saldo: 1000 }, { dia: 31, saldo: 1500 }] }} mes="2026-12" />)
    expect(futura.container.querySelectorAll('path[stroke-dasharray]')).toHaveLength(1)
    expect(futura.container.querySelectorAll('circle')).toHaveLength(0)
  })

  it('a linha cheia é curva (só com os pontos amostrados) e a tracejada continua reta', () => {
    // mês fechado de 31 dias com saldo todo dia: o gráfico usa só começo, 5 em 5 dias e fim (8 pontos = 7 curvas)
    const diario = Array.from({ length: 32 }, (_, dia) => ({ dia, saldo: 1000 + (dia % 7) * 10 }))
    const { container } = render(<GraficoSaldo serie={{ diasNoMes: 31, reais: diario, previstos: [] }} mes="2026-10" />)
    const cheia = container.querySelector('path[stroke-width="2"]:not([stroke-dasharray])')?.getAttribute('d') ?? ''
    expect(cheia).toMatch(/^M[\d.]+ [\d.]+ C/)
    expect(cheia.match(/C/g)?.length).toBeLessThan(31)
    const comPrevisto = render(<GraficoSaldo serie={real} mes="2026-11" />)
    const tracejada = comPrevisto.container.querySelector('path[stroke-dasharray]')?.getAttribute('d') ?? ''
    expect(tracejada).not.toContain('C')
    expect(tracejada).toMatch(/^M[\d.]+ [\d.]+ L[\d.]+ [\d.]+$/)
  })

  it('o pico de um dia entre duas amostras continua no desenho (o ponto mais alto e o mais baixo entram sempre)', () => {
    const diario = Array.from({ length: 32 }, (_, dia) => ({ dia, saldo: dia === 12 ? 5000 : 100 }))
    const { container } = render(<GraficoSaldo serie={{ diasNoMes: 31, reais: diario, previstos: [] }} mes="2026-10" />)
    const d = container.querySelector('path[stroke-width="2"]')?.getAttribute('d') ?? ''
    // x do dia 12 em 300 de largura: 12/31*300 = 116.1 — e está no topo (y = margem de 10)
    expect(d).toContain('116.1 10.0')
  })

  it('desenha a linha pontilhada do saldo inicial, o degradê do preenchimento e a nota ao lado dos dias', () => {
    const { container } = render(<GraficoSaldo serie={real} mes="2026-11" nota="Com investimentos a partir de dezembro" />)
    expect(container.querySelectorAll('line[stroke-dasharray]')).toHaveLength(1)
    const degrade = container.querySelector('linearGradient')?.getAttribute('id') ?? ''
    expect(degrade).not.toBe('')
    expect(container.innerHTML).toContain(`url(#${degrade})`)
    expect(screen.getByText('Com investimentos a partir de dezembro')).toBeTruthy()
  })

  it('mês futuro não tem a linha do saldo inicial (não há linha cheia)', () => {
    const { container } = render(<GraficoSaldo serie={{ diasNoMes: 31, reais: [], previstos: [{ dia: 0, saldo: 1000 }, { dia: 31, saldo: 1500 }] }} mes="2026-12" />)
    expect(container.querySelectorAll('line')).toHaveLength(0)
  })

  it('saldo parado (mesmo valor o mês todo) não quebra o desenho', () => {
    const { container } = render(<GraficoSaldo serie={{ diasNoMes: 30, reais: [{ dia: 0, saldo: 100 }, { dia: 30, saldo: 100 }], previstos: [] }} mes="2026-11" />)
    expect(container.innerHTML).not.toMatch(/NaN/)
  })

  it('sem pontos suficientes, não desenha nada', () => {
    const { container } = render(<GraficoSaldo serie={{ diasNoMes: 30, reais: [{ dia: 0, saldo: 1 }], previstos: [] }} mes="2026-11" />)
    expect(container.innerHTML).toBe('')
  })
})

describe('gráfico nas telas', () => {
  const cfg = { fechamento: null, vencimento: 7 }
  const saldos = { inicial: 457.94, atual: 4882.67, previsto: 1863.65, noFimDoMes: false }

  it('PainelMes mostra o gráfico entre o seletor e os números, só com saldos e série', () => {
    const painel = montarPainel([], '2026-11')
    const caixa = resumoCaixa([], '2026-11', '2026-11-22', cfg, null)
    const { unmount } = render(<PainelMes painel={painel} caixa={caixa} cartoes={[]} mes="2026-11" mesAtual="2026-11" saldos={saldos} serie={real} />)
    expect(screen.getByRole('img', { name: /Saldo das contas em novembro/i })).toBeTruthy()
    unmount()
    render(<PainelMes painel={painel} caixa={caixa} cartoes={[]} mes="2026-11" mesAtual="2026-11" saldos={saldos} />)
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('PainelMes abre com investimentos quando há histórico, e o botão volta para só contas', () => {
    const painel = montarPainel([], '2026-11')
    const caixa = resumoCaixa([], '2026-11', '2026-11-22', cfg, null)
    const com = { saldos: { inicial: 10457.94, atual: 14882.67, previsto: 11863.65, noFimDoMes: false }, serie: { ...real, reais: real.reais.map((p) => ({ ...p, saldo: p.saldo + 10000 })), previstos: real.previstos.map((p) => ({ ...p, saldo: p.saldo + 10000 })) } }
    render(<PainelMes painel={painel} caixa={caixa} cartoes={[]} mes="2026-11" mesAtual="2026-11" saldos={saldos} serie={real} comInvestimentos={com} />)
    expect(screen.getByText(/10\.457,94/)).toBeTruthy()
    expect(screen.getByRole('img', { name: /contas e investimentos/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Só contas' }))
    expect(screen.queryByText(/10\.457,94/)).toBeNull()
    expect(screen.getByText(/457,94/)).toBeTruthy()
  })

  it('PainelPrevisao mostra o gráfico do mês futuro quando há saldos', () => {
    const previsao: Previsao = { mes: '2026-12', parcelas: [], totalParcelas: 0, totalReais: 0, totalMedia: 0, saiDaConta: 0, fatura: 0, gastoPrevisto: 0, renda: 1000, sobraPrevista: 1000, porGrupo: [], mesesNaMedia: [] }
    render(<PainelPrevisao previsao={previsao} mes="2026-12" mesAtual="2026-11" saldos={{ inicial: 1000, previsto: 2000 }} serie={{ diasNoMes: 31, reais: [], previstos: [{ dia: 0, saldo: 1000 }, { dia: 31, saldo: 2000 }] }} />)
    expect(screen.getByRole('img', { name: /dezembro de 2026/i })).toBeTruthy()
  })
})
