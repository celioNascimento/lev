import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GraficoSaldo } from './GraficoSaldo'
import { PainelMes } from './PainelMes'
import { PainelPrevisao } from './PainelPrevisao'
import { montarPainel } from '@/lib/financas/painel'
import { resumoCaixa } from '@/lib/financas/caixa'
import type { Previsao } from '@/lib/financas/previsao'
import type { SerieSaldo } from '@/lib/financas/serie-saldo'

const real: SerieSaldo = { diasNoMes: 30, reais: [{ dia: 0, saldo: 457.94 }, { dia: 10, saldo: 2000 }, { dia: 22, saldo: 4882.67 }], previstos: [{ dia: 22, saldo: 4882.67 }, { dia: 30, saldo: 1863.65 }] }

const semana: SerieSaldo = {
  diasNoMes: 6,
  reais: [{ dia: 0, saldo: 700 }, { dia: 1, saldo: 700 }, { dia: 2, saldo: 1200 }, { dia: 3, saldo: 1200 }, { dia: 4, saldo: 1000 }, { dia: 5, saldo: 1000 }, { dia: 6, saldo: 1000 }],
  previstos: [],
  eixo: ['25/11', '26/11', '27/11', '28/11', '29/11', '30/11', '01/12'].map((texto, x) => ({ x, texto })),
  marcar: 'todos',
}
const fechado: SerieSaldo = {
  diasNoMes: 30,
  reais: Array.from({ length: 31 }, (_, dia) => ({ dia, saldo: 44040.26 - dia * 10 })),
  previstos: [],
  eixo: [{ x: 0, texto: '01/11' }, { x: 7, texto: '07/11' }, { x: 14, texto: '14/11' }, { x: 21, texto: '21/11' }, { x: 30, texto: '30/11' }],
  marcar: 'extremos',
}
const futura: SerieSaldo = { diasNoMes: 31, reais: [], previstos: [{ dia: 0, saldo: 1000 }, { dia: 31, saldo: 1500 }], marcar: 'extremos' }

describe('GraficoSaldo', () => {
  it('semana: cada movimentação é uma bolinha, mesmo no mesmo dia (saldos intermediários)', () => {
    const intermediarios: SerieSaldo = {
      ...semana,
      diasNoMes: 6.5,
      reais: [{ dia: 0, saldo: 1000 }, { dia: 5.4, saldo: 850 }, { dia: 5.9, saldo: 550 }, { dia: 6.5, saldo: 550 }],
    }
    const { container } = render(<GraficoSaldo serie={intermediarios} mes="2026-12" />)
    expect(container.querySelectorAll('circle')).toHaveLength(5) // 4 pontos + o halo de agora
  })

  it('mês em andamento: últimos 7 dias, uma bolinha por dia, datas dd/mm embaixo e valores no eixo lateral', () => {
    const { container } = render(<GraficoSaldo serie={semana} mes="2026-12" />)
    expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/últimos 7 dias: de .*700,00 em 25\/11 a .*1\.000,00 em 01\/12/)
    for (const d of ['25/11', '26/11', '27/11', '28/11', '29/11', '30/11', '01/12']) expect(screen.getByText(d)).toBeTruthy()
    expect(container.querySelectorAll('circle')).toHaveLength(8) // 7 bolinhas + o halo de hoje
    expect(screen.getByText('700')).toBeTruthy() // menor valor do eixo, sem R$
    expect(screen.getByText('1.200')).toBeTruthy() // maior valor do eixo
    expect(container.querySelectorAll('path[stroke-dasharray]')).toHaveLength(0) // sem linha prevista
  })

  it('mês fechado: o mês todo, com o saldo do começo e do fim marcados e escritos', () => {
    const { container } = render(<GraficoSaldo serie={fechado} mes="2026-11" />)
    expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/44\.040,26 no começo a .*43\.740,26 no fim/)
    expect(container.querySelectorAll('circle')).toHaveLength(2)
    expect(screen.getByText(/44\.040,26/, { selector: 'text' })).toBeTruthy()
    expect(screen.getByText(/43\.740,26/, { selector: 'text' })).toBeTruthy()
    expect(screen.getByText('01/11')).toBeTruthy()
    expect(screen.getByText('30/11')).toBeTruthy()
  })

  it('mês futuro: linha tracejada reta do inicial ao previsto, com as duas pontas marcadas', () => {
    const { container } = render(<GraficoSaldo serie={futura} mes="2026-12" />)
    const tracejada = container.querySelector('path[stroke-dasharray]')?.getAttribute('d') ?? ''
    expect(tracejada).toMatch(/^M[\d.]+ [\d.]+ L[\d.]+ [\d.]+$/)
    expect(container.querySelectorAll('circle')).toHaveLength(2)
    expect(screen.getByText('01/12')).toBeTruthy() // rótulos do mês inteiro, mesmo sem `eixo` na série
    expect(screen.getByText('31/12')).toBeTruthy()
  })

  it('a linha cheia é curva (poucos pontos) e passa pelo pico de um dia entre duas amostras', () => {
    const diario = Array.from({ length: 32 }, (_, dia) => ({ dia, saldo: dia === 12 ? 5000 : 100 }))
    const { container } = render(<GraficoSaldo serie={{ diasNoMes: 31, reais: diario, previstos: [] }} mes="2026-10" />)
    const d = container.querySelector('path[stroke-width="2"]')?.getAttribute('d') ?? ''
    expect(d).toMatch(/^M[\d.]+ [\d.]+ C/)
    // x do dia 12: 54 + 12/31 * 268 = 157.7; o pico fica no topo da área (y = 16)
    expect(d).toContain('157.7 16.0')
  })

  it('desenha as linhas de grade do eixo, o degradê do preenchimento e a nota abaixo', () => {
    const { container } = render(<GraficoSaldo serie={fechado} mes="2026-11" nota="Com investimentos a partir de dezembro" />)
    expect(container.querySelectorAll('line[stroke-dasharray]')).toHaveLength(4)
    const degrade = container.querySelector('linearGradient')?.getAttribute('id') ?? ''
    expect(degrade).not.toBe('')
    expect(container.innerHTML).toContain(`url(#${degrade})`)
    expect(screen.getByText('Com investimentos a partir de dezembro')).toBeTruthy()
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

  it('PainelMes mostra só as contas, sem botão de investimentos', () => {
    const painel = montarPainel([], '2026-11')
    const caixa = resumoCaixa([], '2026-11', '2026-11-22', cfg, null)
    render(<PainelMes painel={painel} caixa={caixa} cartoes={[]} mes="2026-11" mesAtual="2026-11" saldos={saldos} serie={real} />)
    expect(screen.getByRole('img', { name: /Saldo das contas em novembro/i })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Só contas' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Com investimentos' })).toBeNull()
  })

  it('PainelPrevisao mostra o gráfico do mês futuro quando há saldos', () => {
    const previsao: Previsao = { mes: '2026-12', parcelas: [], totalParcelas: 0, totalReais: 0, totalProjetos: 0, projetos: [], totalMedia: 0, saiDaConta: 0, fatura: 0, gastoPrevisto: 0, renda: 1000, sobraPrevista: 1000, porGrupo: [], mesesNaMedia: [] }
    render(<PainelPrevisao previsao={previsao} mes="2026-12" mesAtual="2026-11" saldos={{ inicial: 1000, previsto: 2000 }} serie={{ diasNoMes: 31, reais: [], previstos: [{ dia: 0, saldo: 1000 }, { dia: 31, saldo: 2000 }] }} />)
    expect(screen.getByRole('img', { name: /dezembro de 2026/i })).toBeTruthy()
  })

  it('variação pequena perto do saldo não vira um penhasco: a escala abre e a queda de R$ 6,80 fica quase reta', () => {
    const quase: SerieSaldo = {
      diasNoMes: 6.4,
      reais: [{ dia: 0, saldo: 4940.14 }, { dia: 2, saldo: 4940.98 }, { dia: 2.42, saldo: 4934.18 }, { dia: 6.4, saldo: 4934.18 }],
      previstos: [],
      eixo: ['29/11', '30/11', '01/12'].map((texto, x) => ({ x, texto })),
      marcar: 'todos',
    }
    const { container } = render(<GraficoSaldo serie={quase} mes="2026-12" />)
    const ys = [...container.querySelectorAll('circle')].map((c) => Number(c.getAttribute('cy')))
    // sem o piso, o pico e o fundo ficariam a ~88 de distância (a área toda); com ele, a diferença é pequena.
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(10)
    const menorTick = Math.min(...[...container.querySelectorAll('text')].map((n) => Number((n.textContent ?? '').replace('.', '').replace(',', '.'))).filter((n) => n > 1000))
    expect(menorTick).toBeLessThan(4900)
  })
})
