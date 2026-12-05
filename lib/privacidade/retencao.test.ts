import { describe, expect, it } from 'vitest'
import { PRAZOS_DE_RETENCAO, retencaoApaga, totalDeLinhas, validarPrazos } from './retencao'

describe('prazos de retenção', () => {
  it('os prazos aprovados são os do desenho', () => {
    expect(PRAZOS_DE_RETENCAO).toMatchObject({ convitesDias: 90, codigosTabletDias: 90, cofreLixeiraDias: 30, tarefasConferidasDias: 90, pedidosDecididosDias: 365, textoPedidosDias: 90 })
    expect(PRAZOS_DE_RETENCAO.provasDias).toBeGreaterThanOrEqual(5 * 365)
  })
  it('os prazos padrão são válidos', () => expect(validarPrazos(PRAZOS_DE_RETENCAO)).toBeNull())
  it('recusa zero, negativo e fração (zero apagaria tudo o que venceu hoje)', () => {
    for (const ruim of [0, -1, 1.5, Number.NaN]) expect(validarPrazos({ ...PRAZOS_DE_RETENCAO, cofreLixeiraDias: ruim })).toContain('cofreLixeiraDias')
  })
})

describe('retencaoApaga', () => {
  it('só apaga com LEV_RETENCAO_APAGAR=sim; o resto é modo contagem', () => {
    expect(retencaoApaga({})).toBe(false)
    expect(retencaoApaga({ LEV_RETENCAO_APAGAR: '' })).toBe(false)
    expect(retencaoApaga({ LEV_RETENCAO_APAGAR: 'true' })).toBe(false)
    expect(retencaoApaga({ LEV_RETENCAO_APAGAR: 'SIM' })).toBe(false)
    expect(retencaoApaga({ LEV_RETENCAO_APAGAR: 'sim' })).toBe(true)
  })
})

describe('totalDeLinhas', () => {
  it('soma as contagens', () => {
    expect(totalDeLinhas({ convites: 1, codigosTablet: 2, cofreLixeira: 3, tarefasConferidas: 4, pedidosDecididos: 5, textoPedidos: 6, provasExclusoes: 7, provasConsentimentos: 8, provasPedidos: 9 })).toBe(45)
  })
})
