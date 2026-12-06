import { describe, expect, it } from 'vitest'
import { escolherBlocos } from './escolha'

describe('escolherBlocos', () => {
  it('sem pedido, vale o padrão do catálogo para adulto: fichas, projetos ativos e próximos dias', () => {
    expect(escolherBlocos(null, 'adulto')).toEqual({
      fichas: ['saldo', 'fatura', 'falta-pagar', 'investimentos', 'falta-projetos'],
      cartoes: ['projetos-ativos'],
      proximosDias: true,
    })
  })

  it('filho só tem o que o catálogo libera para ele (sem finanças)', () => {
    expect(escolherBlocos(null, 'filho')).toEqual({ fichas: [], cartoes: [], proximosDias: true })
    expect(escolherBlocos(['saldo', 'veiculos', 'cofre', 'lista-de-compras'], 'filho')).toEqual({ fichas: [], cartoes: ['lista-de-compras'], proximosDias: false })
  })

  it('tablet também não vê finanças nem veículos', () => {
    const e = escolherBlocos(['saldo', 'veiculos', 'proximo-compromisso'], 'quadro')
    expect(e.fichas).toEqual([])
    expect(e.cartoes).toEqual(['proximo-compromisso'])
  })

  it('respeita a ordem pedida e separa fichas de cartões', () => {
    expect(escolherBlocos(['veiculos', 'fatura', 'saldo', 'cofre'], 'adulto')).toEqual({ fichas: ['fatura', 'saldo'], cartoes: ['veiculos', 'cofre'], proximosDias: false })
  })

  it('"proximos-dias" ligado só quando pedido', () => {
    expect(escolherBlocos(['saldo', 'proximos-dias'], 'adulto').proximosDias).toBe(true)
    expect(escolherBlocos(['saldo'], 'adulto').proximosDias).toBe(false)
  })

  it('ignora repetidos e o que não existe', () => {
    expect(escolherBlocos(['saldo', 'saldo', 'xyz', '__proto__'], 'adulto')).toEqual({ fichas: ['saldo'], cartoes: [], proximosDias: false })
  })

  it('pedido sem nada válido volta ao padrão', () => {
    expect(escolherBlocos(['xyz'], 'adulto')).toEqual(escolherBlocos(null, 'adulto'))
    expect(escolherBlocos([], 'adulto')).toEqual(escolherBlocos(null, 'adulto'))
  })
})
