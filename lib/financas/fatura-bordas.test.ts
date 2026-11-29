import { describe, expect, it } from 'vitest'
import { fechamentoDaFatura, mesDoCaixa, type ConfigFatura } from './fatura'
import { faturaDoCartao } from './cartao-fatura'
import type { TransacaoBruta } from './tipos'

// Garantia de que cada compra do cartão soma em UMA fatura só (nem perdida, nem repetida), em todos os dias de borda.
// Dados inventados; nada de valores reais no repositório.

const CFG: ConfigFatura = { fechamento: 30, vencimento: 7 }
let n = 0
const compra = (data: string, valor: number): TransacaoBruta => ({
  id: `c${n++}`, descricao: 'LOJA', valor, tipo: 'DEBIT', data: `${data}T15:00:00Z`, categoria: 'Shopping', contaTipo: 'CREDIT', contaId: 'nu',
})

// Um dia sim, outro também, durante mais de um ano, com valores diferentes (para um erro não se esconder atrás de outro).
function ano(): TransacaoBruta[] {
  const lista: TransacaoBruta[] = []
  const inicio = Date.UTC(2026, 0, 1)
  for (let d = 0; d < 460; d++) lista.push(compra(new Date(inicio + d * 86_400_000).toISOString().slice(0, 10), 10 + d * 0.37))
  return lista
}

describe('cada compra cai em exatamente uma fatura', () => {
  const configs: Record<string, ConfigFatura> = {
    'fecha dia 30': CFG,
    'fecha no último dia': { fechamento: null, vencimento: 7 },
    'fechamentos digitados diferentes por mês': { ...CFG, fechamentos: { '2026-03': '2026-02-27', '2026-11': '2026-10-30', '2026-12': '2026-11-30', '2027-01': '2026-12-29' } },
  }
  for (const [nome, config] of Object.entries(configs)) {
    it(`soma das faturas = soma das compras (${nome})`, () => {
      const t = ano()
      const total = Math.round(t.reduce((s, x) => s + x.valor, 0) * 100) / 100
      const meses = new Set(t.map((x) => mesDoCaixa(x.data, config, null)))
      let somaFaturas = 0
      const vistas = new Set<string>()
      for (const mes of meses) {
        const f = faturaDoCartao({ transacoes: t, cartaoId: 'nu', totalCartoes: 1, mes, hoje: '2028-01-01', config, digitada: null })
        somaFaturas += f.soma
        for (const c of f.compras) {
          expect(vistas.has(c.id)).toBe(false) // nenhuma compra em duas faturas
          vistas.add(c.id)
        }
      }
      expect(vistas.size).toBe(t.length) // nenhuma compra perdida
      expect(Math.round(somaFaturas * 100) / 100).toBe(total)
    })
  }

  it('cada compra fica depois do fechamento da fatura anterior e antes do fechamento da sua', () => {
    for (const x of ano()) {
      const mes = mesDoCaixa(x.data, CFG, null)
      const dia = x.data.slice(0, 10)
      expect(dia < fechamentoDaFatura(mes, CFG)).toBe(true)
      expect(dia >= fechamentoDaFatura(shift(mes), CFG)).toBe(true)
    }
  })
})

const shift = (mes: string) => {
  const [a, m] = mes.split('-').map(Number)
  const t = a * 12 + (m - 1) - 1
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}

describe('dias de borda do fechamento (dia 30, vence dia 7)', () => {
  const casos: [string, string][] = [
    ['2026-11-29', '2026-12'], // último dia dentro da fatura de dezembro
    ['2026-11-30', '2027-01'], // no dia do fechamento já vai para a próxima
    ['2026-12-01', '2027-01'],
    ['2026-12-29', '2027-01'],
    ['2026-12-30', '2027-02'],
    ['2026-12-31', '2027-02'],
    ['2027-01-01', '2027-02'],
    ['2027-02-27', '2027-03'],
    ['2027-02-28', '2027-04'], // fevereiro fecha no último dia (28)
  ]
  for (const [dia, fatura] of casos) it(`compra em ${dia} entra na fatura de ${fatura}`, () => expect(mesDoCaixa(`${dia}T15:00:00Z`, CFG, null)).toBe(fatura))

  it('compra feita à noite (horário de Brasília) conta no dia local, não no dia UTC', () => {
    // 29/11 às 22h em Brasília = 30/11 01h UTC: ainda é a fatura de dezembro.
    expect(mesDoCaixa('2026-11-30T01:00:00Z', CFG, null)).toBe('2026-12')
    // 30/11 às 22h em Brasília = 01/12 01h UTC: já é a fatura seguinte.
    expect(mesDoCaixa('2026-12-01T01:00:00Z', CFG, null)).toBe('2027-01')
  })

  it('o fechamento digitado de uma fatura vale mais que o dia configurado', () => {
    const cfg: ConfigFatura = { ...CFG, fechamentos: { '2026-11': '2026-10-30' } }
    expect(mesDoCaixa('2026-10-30T15:00:00Z', cfg, null)).toBe('2026-12') // fechou em 30/10: a compra de 30/10 é de dezembro
    expect(mesDoCaixa('2026-10-29T15:00:00Z', cfg, null)).toBe('2026-11')
  })
})
