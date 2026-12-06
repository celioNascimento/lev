import { describe, expect, it } from 'vitest'
import type { ResumoCaixa } from '@/lib/financas/caixa'
import { HREF_DO_MES, cartaoDoMes } from './mes'

const caixa = (extra: Partial<ResumoCaixa> = {}): ResumoCaixa => ({ mes: '2026-12', entrou: 5000, saiu: 3000.5, fatura: 1250, faturaPaga: false, faturaAberta: true, sobrou: 749.5, pagamentos: [], ...extra })

describe('cartaoDoMes', () => {
  it('as quatro linhas do caixa, com o mês no título e o toque levando à aba Mês', () => {
    const c = cartaoDoMes(caixa(), false)
    expect(c?.id).toBe('como-esta-o-mes')
    expect(c?.titulo).toBe('Como está o mês · dezembro')
    expect(c?.linhas.map((l) => [l.rotulo, l.valor, l.descricao])).toEqual([
      ['Entrou', expect.stringContaining('5.000,00'), null],
      ['Saiu da conta', expect.stringContaining('3.000,50'), null],
      ['Fatura', expect.stringContaining('1.250,00'), 'em aberto'],
      ['Sobrou', expect.stringContaining('749,50'), null],
    ])
    expect(c?.linhas.every((l) => l.href === HREF_DO_MES)).toBe(true)
  })

  it('mês negativo vira "Faltou", com o valor sem sinal', () => {
    const c = cartaoDoMes(caixa({ sobrou: -320.1 }), false)
    const ultima = c?.linhas[3]
    expect(ultima?.rotulo).toBe('Faltou')
    expect(ultima?.valor).toContain('320,10')
    expect(ultima?.valor).not.toContain('-')
  })

  it('fatura paga, sem fatura e fatura sem situação conhecida', () => {
    expect(cartaoDoMes(caixa({ faturaAberta: false, faturaPaga: true }), false)?.linhas[2].descricao).toBe('paga')
    expect(cartaoDoMes(caixa({ fatura: 0, faturaAberta: false }), false)?.linhas[2].descricao).toBeNull()
    expect(cartaoDoMes(caixa({ faturaAberta: false, faturaPaga: false }), false)?.linhas[2].descricao).toBeNull()
  })

  it('valores escondidos: só o marcador, em todas as linhas', () => {
    const c = cartaoDoMes(caixa(), true)
    expect(c?.linhas.map((l) => l.valor)).toEqual(['R$ ••••', 'R$ ••••', 'R$ ••••', 'R$ ••••'])
    expect(JSON.stringify(c)).not.toMatch(/\d{3}/)
  })

  it('sem leitura ou mês vazio: sem cartão', () => {
    expect(cartaoDoMes(null, false)).toBeNull()
    expect(cartaoDoMes(caixa({ entrou: 0, saiu: 0, fatura: 0, sobrou: 0, faturaAberta: false }), false)).toBeNull()
  })

  it('só entrada já mostra o cartão', () => {
    expect(cartaoDoMes(caixa({ saiu: 0, fatura: 0, sobrou: 5000, faturaAberta: false }), false)).not.toBeNull()
  })
})
