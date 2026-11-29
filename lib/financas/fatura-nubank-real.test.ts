import { describe, expect, it } from 'vitest'
import { comFechamentos, type ConfigFatura } from './fatura'
import { conferirFatura } from './fatura-exata'
import type { TransacaoBruta } from './tipos'

// Caso real (OFX do Nubank de 07/12/2026): a fatura de dezembro fechou em 30/11 e a de novembro em 30/10.
// As compras de 30 e 31/10 entraram em DEZEMBRO, porque o Nubank põe na próxima fatura o que é comprado no dia do fechamento.
// As datas abaixo são as que o Pluggy trouxe (dia local de São Paulo).
let n = 0
const compra = (valor: number, dia: string): TransacaoBruta => ({
  id: `n${++n}`, descricao: `Compra ${n}`, valor, tipo: 'DEBIT', data: `${dia}T15:00:00-03:00`, categoria: 'Shopping', contaTipo: 'CREDIT',
})

const compras = [
  compra(6.4, '2026-10-29'), // fatura de novembro
  compra(8, '2026-10-30'),
  compra(276.35, '2026-10-30'),
  compra(6, '2026-10-31'),
  compra(19.33, '2026-10-31'),
  compra(45.97, '2026-10-31'),
  compra(97.4, '2026-10-31'),
  compra(2713.33, '2026-11-15'), // o resto das compras de novembro, somadas
]

const NUBANK: ConfigFatura = { fechamento: 30, vencimento: 7 }

describe('fatura de dezembro do Nubank (caso real)', () => {
  it('as compras de 30 e 31/10 entram em dezembro, e a de 29/10 fica em novembro', () => {
    const dez = conferirFatura(compras, '2026-12', '2026-11-29', NUBANK, null, false)
    expect(dez.soma).toBe(3166.38) // 2713,33 + 453,05
    const nov = conferirFatura(compras, '2026-11', '2026-11-29', NUBANK, null, true)
    expect(nov.soma).toBe(6.4)
  })

  it('com o total do app (R$ 3.472,86), a diferença que sobra é só o que o Pluggy ainda não trouxe', () => {
    const dez = conferirFatura(compras, '2026-12', '2026-11-29', NUBANK, { total: 3472.86, fechamento: null, vencimento: null }, false)
    // 3.472,86 − 3.166,38 = 306,48: Vercel final (99,49 a mais) + 3 compras de 28/11 ainda não sincronizadas (206,99).
    expect(dez).toMatchObject({ situacao: 'falta', diferenca: 306.48 })
  })

  it('fechamentos digitados de cada fatura (30/10 e 30/11) dão o mesmo resultado, sem depender do dia configurado', () => {
    const config = comFechamentos({ fechamento: 15, vencimento: 7 }, [
      { mes: '2026-11', fechamento: '2026-10-30' },
      { mes: '2026-12', fechamento: '2026-11-30' },
    ])
    expect(conferirFatura(compras, '2026-12', '2026-11-29', config, null, false).soma).toBe(3166.38)
    expect(conferirFatura(compras, '2026-11', '2026-11-29', config, null, true).soma).toBe(6.4)
  })
})
