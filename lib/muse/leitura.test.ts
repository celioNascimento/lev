import { describe, expect, it } from 'vitest'
import { achadosGuardados, quandoFoiEnviada, validadeDaLeitura, validarLeitura, ROTA_DA_LEITURA, TELAS_DA_LEITURA } from './leitura'

const achado = { titulo: 'Renda não entrou', causa: 'Entrou R$ 20,74; em novembro entrou R$ 8.200.', acao: 'Conferir se o salário foi lançado.', tela: 'renda' }

describe('validarLeitura', () => {
  it('aceita 1 a 5 achados e completa urgente com false', () => {
    const r = validarLeitura({ achados: [achado, { ...achado, urgente: true }] })
    expect(r.ok && r.valor.map((a) => a.urgente)).toEqual([false, true])
  })
  it('limpa espaços e caracteres invisíveis', () => {
    const r = validarLeitura({ achados: [{ ...achado, titulo: '  Renda​   atrasada ' }] })
    expect(r.ok && r.valor[0].titulo).toBe('Renda atrasada')
  })
  it('recusa corpo fora do formato, lista vazia ou com mais de 5, e campo de fora', () => {
    for (const ruim of [null, [], 'x', {}, { achados: [] }, { achados: Array(6).fill(achado) }, { achados: [achado], extra: 1 }, { achados: [{ ...achado, valor: 10 }] }, { achados: ['x'] }]) expect(validarLeitura(ruim).ok).toBe(false)
  })
  it('recusa tela fora da lista, urgente que não é booleano e textos fora do tamanho', () => {
    expect(validarLeitura({ achados: [{ ...achado, tela: 'investimentos' }] }).ok).toBe(false)
    expect(validarLeitura({ achados: [{ ...achado, urgente: 'sim' }] }).ok).toBe(false)
    expect(validarLeitura({ achados: [{ ...achado, titulo: 'a' }] }).ok).toBe(false)
    expect(validarLeitura({ achados: [{ ...achado, titulo: 'a'.repeat(81) }] }).ok).toBe(false)
    expect(validarLeitura({ achados: [{ ...achado, causa: 'a'.repeat(281) }] }).ok).toBe(false)
    expect(validarLeitura({ achados: [{ ...achado, acao: 'a'.repeat(201) }] }).ok).toBe(false)
    expect(validarLeitura({ achados: [{ ...achado, causa: 42 }] }).ok).toBe(false)
  })
  it('recusa link e endereço de site no texto', () => {
    for (const t of ['veja https://exemplo.com', 'abra www.exemplo.com.br', 'procuroquemfaca.com.br']) {
      const r = validarLeitura({ achados: [{ ...achado, acao: t }] })
      expect(r.ok).toBe(false)
    }
  })
  it('toda tela da lista tem rota', () => {
    for (const t of TELAS_DA_LEITURA) expect(ROTA_DA_LEITURA[t].startsWith('/contas')).toBe(true)
  })
})

describe('guardados, validade e data de envio', () => {
  it('descarta o que o banco devolver fora do formato', () => {
    expect(achadosGuardados('x')).toEqual([])
    expect(achadosGuardados([{ titulo: 'x' }])).toEqual([])
    expect(achadosGuardados([{ ...achado, urgente: false }])).toHaveLength(1)
  })
  it('vale 7 dias', () => {
    expect(validadeDaLeitura(new Date('2026-12-14T17:00:00Z')).toISOString()).toBe('2026-12-21T17:00:00.000Z')
  })
  it('diz hoje, ontem ou a data, no horário de São Paulo', () => {
    const agora = new Date('2026-12-14T18:00:00Z') // 15h em Brasília
    expect(quandoFoiEnviada('2026-12-14T17:05:00Z', agora)).toBe('enviada hoje às 14h05')
    expect(quandoFoiEnviada('2026-12-13T12:10:00Z', agora)).toBe('enviada ontem às 09h10')
    expect(quandoFoiEnviada('2026-12-10T12:10:00Z', agora)).toBe('enviada em 10/12 às 09h10')
  })
})
