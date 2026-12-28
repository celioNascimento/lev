import { describe, expect, it } from 'vitest'
import { CHAMADAS_POR_MINUTO, ERRO_ESCRITAS_DIRETAS, ESCRITAS_DIRETAS_POR_HORA, LIMITE_PEDIDOS_POR_HORA, LIMITE_PENDENTES, excedeuChamadasPorMinuto, podeCriarPedido, podeEscreverDireto } from './limite'

describe('limites do conector', () => {
  it('reaproveita os limites do Muse', () => {
    expect(CHAMADAS_POR_MINUTO).toBe(60)
    expect(excedeuChamadasPorMinuto(60)).toBe(false)
    expect(excedeuChamadasPorMinuto(61)).toBe(true)
    expect(LIMITE_PENDENTES).toBe(5)
    expect(LIMITE_PEDIDOS_POR_HORA).toBe(10)
    expect(podeCriarPedido({ pendentes: 5, naUltimaHora: 0 }).ok).toBe(false)
  })
  it('escrita direta: 30 por hora', () => {
    expect(ESCRITAS_DIRETAS_POR_HORA).toBe(30)
    expect(podeEscreverDireto(0)).toEqual({ ok: true })
    expect(podeEscreverDireto(29)).toEqual({ ok: true })
    expect(podeEscreverDireto(30)).toEqual({ ok: false, erro: ERRO_ESCRITAS_DIRETAS })
  })
  it('número estranho recusa', () => {
    for (const n of [NaN, Infinity, -1]) expect(podeEscreverDireto(n).ok).toBe(false)
  })
})
