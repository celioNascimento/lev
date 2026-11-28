import { describe, expect, it } from 'vitest'
import { classificar } from './classificar'
import { contarIguais, sugerirTrecho } from './estabelecimento'
import { avaliarSaude, diasNoMes, mediaGastoMensal } from './saude'
import type { TransacaoBruta } from './tipos'

describe('sugerirTrecho', () => {
  it('tira números, códigos e acentos', () => {
    expect(sugerirTrecho('PADARIA SÃO JOÃO 0123')).toBe('padaria sao joao')
    expect(sugerirTrecho('MERCADO CONDOR LONDRINA PR FILIAL 02')).toBe('mercado condor londrina')
  })
  it('tira o prefixo de portal de pagamento e a parcela', () => {
    expect(sugerirTrecho('Zp*Delmasch 3/3')).toBe('delmasch')
    expect(sugerirTrecho('MP*PADARIA DO ZE 1/2')).toBe('padaria do ze')
  })
  it('em Pix, usa o nome da pessoa e não o texto genérico nem o CPF', () => {
    expect(sugerirTrecho('Transferência enviada pelo Pix - MARIA SILVA - •••.123.456-78 - NU PAGAMENTOS')).toBe('maria silva')
  })
  it('nunca devolve vazio', () => {
    expect(sugerirTrecho('1234 5678')).not.toBe('')
  })
})

describe('contarIguais', () => {
  const lista = [
    { id: '1', descricao: 'PADARIA SÃO JOÃO 01' },
    { id: '2', descricao: 'Padaria Sao Joao' },
    { id: '3', descricao: 'MERCADO X' },
  ]
  it('conta sem diferenciar caixa e acento', () => {
    expect(contarIguais(lista, 'padaria são joão')).toBe(2)
    expect(contarIguais(lista, '')).toBe(0)
  })
})

describe('regra por transação', () => {
  const t: TransacaoBruta = { id: 'a', descricao: 'PADARIA SÃO JOÃO', valor: -10, tipo: 'DEBIT', data: '2026-11-10T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK' }
  it('vale mais que a regra por trecho, e cria categoria própria', () => {
    const c = classificar(t, [
      { contem: 'padaria', grupo: 'Padaria' },
      { transacaoId: 'a', grupo: 'Café da manhã' },
    ])
    expect(c.grupo).toBe('Café da manhã')
    expect(classificar(t, [{ contem: 'padaria', grupo: 'Padaria' }]).grupo).toBe('Padaria')
    expect(classificar({ ...t, id: 'b' }, [{ transacaoId: 'a', grupo: 'X' }]).grupo).toBe('Mercado')
  })
})

describe('diasNoMes', () => {
  it('conta os dias, inclusive fevereiro bissexto', () => {
    expect(diasNoMes('2026-11')).toBe(30)
    expect(diasNoMes('2028-02')).toBe(29)
  })
})

describe('mediaGastoMensal', () => {
  const t = (valor: number, data: string): TransacaoBruta => ({ id: data + valor, descricao: 'X', valor: -valor, tipo: 'DEBIT', data, categoria: 'Groceries', contaTipo: 'BANK' })
  it('média dos meses anteriores completos', () => {
    const r = mediaGastoMensal([t(1000, '2026-08-01T15:00:00Z'), t(2000, '2026-09-10T15:00:00Z'), t(3000, '2026-10-10T15:00:00Z'), t(500, '2026-11-02T15:00:00Z')], '2026-11')
    expect(r).toEqual({ media: 2000, mesesUsados: 3 })
  })
  it('ignora o primeiro mês quando a leitura começou no meio dele', () => {
    const r = mediaGastoMensal([t(100, '2026-08-30T15:00:00Z'), t(2000, '2026-09-10T15:00:00Z'), t(3000, '2026-10-10T15:00:00Z')], '2026-11')
    expect(r).toEqual({ media: 2500, mesesUsados: 2 })
  })
  it('sem histórico, não inventa', () => {
    expect(mediaGastoMensal([], '2026-11')).toBeNull()
    expect(mediaGastoMensal([t(100, '2026-11-02T15:00:00Z')], '2026-11')).toBeNull()
  })
})

describe('avaliarSaude', () => {
  const base = {
    renda: 8000, gastoDoMes: 2000, gastosPorGrupo: [{ grupo: 'Mercado', total: 900 }, { grupo: 'Comer fora', total: 300 }],
    diaDoMes: 10, diasNoMes: 30, orcamentos: { Mercado: 1000, 'Comer fora': 250, Carro: 500 },
    investido: 12000, mediaMensal: { media: 4000, mesesUsados: 3 }, fatura: 3400, parcelasFuturas: 600,
  }
  it('termômetro do mês: projeta o gasto até o fim e classifica', () => {
    const s = avaliarSaude(base)
    expect(s.gastoDaRenda).toMatchObject({ pct: 25, restante: 6000, projecao: 6000, situacao: 'tranquilo' })
    expect(avaliarSaude({ ...base, gastoDoMes: 3000 }).gastoDaRenda).toMatchObject({ projecao: 9000, situacao: 'estourado' })
    expect(avaliarSaude({ ...base, gastoDoMes: 2400 }).gastoDaRenda?.situacao).toBe('atencao')
  })
  it('reserva em meses de gasto', () => {
    expect(avaliarSaude(base).reserva).toMatchObject({ meses: 3, situacao: 'boa' })
    expect(avaliarSaude({ ...base, investido: 2000 }).reserva?.situacao).toBe('baixa')
    expect(avaliarSaude({ ...base, investido: 30000 }).reserva?.situacao).toBe('forte')
    expect(avaliarSaude({ ...base, mediaMensal: null }).reserva).toBeNull()
  })
  it('peso do cartão na renda', () => {
    expect(avaliarSaude(base).cartao).toEqual({ fatura: 3400, pctRenda: 42.5, parcelasFuturas: 600 })
  })
  it('orçamento por categoria: do mais cheio para o mais folgado, sem gasto = 0%', () => {
    const o = avaliarSaude(base).orcamentos
    expect(o.map((l) => [l.grupo, l.pct, l.estado])).toEqual([
      ['Comer fora', 120, 'estourou'],
      ['Mercado', 90, 'perto'],
      ['Carro', 0, 'ok'],
    ])
  })
  it('sem renda cadastrada, não calcula o que depende dela', () => {
    const s = avaliarSaude({ ...base, renda: null })
    expect(s).toMatchObject({ semRenda: true, gastoDaRenda: null, cartao: null })
    expect(s.reserva).not.toBeNull()
  })
})
