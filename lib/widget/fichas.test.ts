import { describe, expect, it } from 'vitest'
import type { DadosDasFichas } from '@/lib/home/fichas'
import type { ResumoProjetosHome } from '@/lib/projetos/resumo-home'
import { fichasDoWidget, ordemDasFichas, VALOR_ESCONDIDO } from './fichas'

const projetos: ResumoProjetosHome = { projetos: [{ id: 'p1', nome: 'Reforma', previsto: 10000, gasto: 6000, falta: 4000 }], faltaNoMes: 2300 }
const tudo: DadosDasFichas = { saldoContas: 3402.86, fatura: 1250, investimentos: 15000, projetos, contasAPagar: { falta: 860, atrasadas: 0 } }
const sem: DadosDasFichas = { saldoContas: null, fatura: null, investimentos: null, projetos: null, contasAPagar: null }
const ORDEM = ['saldo', 'fatura', 'falta-pagar', 'investimentos', 'falta-projetos'] as const

describe('ordemDasFichas', () => {
  it('sem pedido, vale o padrão do catálogo para adulto', () => {
    expect(ordemDasFichas(null, 'adulto')).toEqual([...ORDEM])
  })
  it('filho e tablet não veem finanças', () => {
    expect(ordemDasFichas(null, 'filho')).toEqual([])
    expect(ordemDasFichas(['saldo'], 'filho')).toEqual([])
    expect(ordemDasFichas(null, 'quadro')).toEqual([])
  })
  it('respeita a ordem pedida, sem repetir e ignorando o que não existe', () => {
    expect(ordemDasFichas(['investimentos', 'saldo', 'saldo', 'cofre', 'xyz'], 'adulto')).toEqual(['investimentos', 'saldo'])
  })
  it('pedido sem nada válido volta ao padrão', () => {
    expect(ordemDasFichas(['xyz', 'proximos-dias'], 'adulto')).toEqual([...ORDEM])
    expect(ordemDasFichas([], 'adulto')).toEqual([...ORDEM])
  })
})

describe('fichasDoWidget', () => {
  it('formata valor, rótulo e destino de cada ficha, na ordem pedida', () => {
    const f = fichasDoWidget(['fatura', 'saldo', 'falta-projetos'], tudo, false)
    expect(f.map((x) => x.id)).toEqual(['fatura', 'saldo', 'falta-projetos'])
    expect(f[0]).toMatchObject({ rotulo: 'Fatura em aberto', href: '/contas/cartao', tom: null })
    expect(f[0].valor).toMatch(/^R\$\s1\.250,00$/)
    expect(f[1].valor).toMatch(/^R\$\s3\.402,86$/)
    expect(f[2]).toMatchObject({ rotulo: 'Falta nos projetos', href: '/projetos' })
  })

  it('ficha sem dado não aparece (sem cartão, sem projeto ativo)', () => {
    expect(fichasDoWidget(ORDEM, sem, false)).toEqual([])
    const semProjetosAtivos = { ...tudo, projetos: { projetos: [], faltaNoMes: 0 } }
    expect(fichasDoWidget(ORDEM, semProjetosAtivos, false).map((x) => x.id)).not.toContain('falta-projetos')
  })

  it('saldo negativo e contas atrasadas ficam em tom "ruim", com o aviso no rótulo', () => {
    const f = fichasDoWidget(['saldo', 'falta-pagar'], { ...tudo, saldoContas: -50, contasAPagar: { falta: 300, atrasadas: 2 } }, false)
    expect(f[0].tom).toBe('ruim')
    expect(f[1]).toMatchObject({ rotulo: 'Falta pagar · 2 atrasadas', tom: 'ruim' })
    expect(fichasDoWidget(['falta-pagar'], { ...tudo, contasAPagar: { falta: 300, atrasadas: 1 } }, false)[0].rotulo).toBe('Falta pagar · 1 atrasada')
  })

  it('com valores escondidos, nenhum número sai do servidor', () => {
    const f = fichasDoWidget(ORDEM, { ...tudo, saldoContas: -50 }, true)
    expect(f.every((x) => x.valor === VALOR_ESCONDIDO)).toBe(true)
    expect(JSON.stringify(f)).not.toMatch(/\d{2,}[.,]\d/)
    expect(f[0].tom).toBe('ruim') // o aviso continua, o número não
  })
})
