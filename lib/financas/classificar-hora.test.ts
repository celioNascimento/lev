import { describe, expect, it } from 'vitest'
import { horaDoLancamento, horaLocal } from './classificar'

describe('horaLocal', () => {
  it('converte para o horário de Brasília (Mp *Webebidas: 29/11 01:16 UTC = 28/11 22:16)', () => {
    expect(horaLocal('2026-11-29T01:16:17.001Z')).toBe('22:16')
    expect(horaLocal('2026-11-26T14:13:03.001Z')).toBe('11:13')
  })
  it('usa 24 horas e dois dígitos', () => {
    expect(horaLocal('2026-11-26T10:07:00Z')).toBe('07:07')
    expect(horaLocal('2026-11-27T03:00:00Z')).toBe('00:00')
  })
})

describe('horaDoLancamento', () => {
  it('lançamento do banco tem hora', () => {
    expect(horaDoLancamento({ data: '2026-11-29T01:16:17.001Z' })).toBe('22:16')
  })
  it('lançamento manual não tem hora de verdade', () => {
    expect(horaDoLancamento({ data: '2026-11-29T12:00:00Z', manual: true })).toBeNull()
  })
})
