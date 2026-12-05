import { describe, expect, it } from 'vitest'
import { aceiteEmDia, marcouAceite, MARCA_DO_ACEITE, precisaAceitar } from './aceite'

describe('aceite dos textos legais', () => {
  it('só vale a versão atual', () => {
    expect(aceiteEmDia({ [MARCA_DO_ACEITE]: '2026-12' }, '2026-12')).toBe(true)
    expect(aceiteEmDia({ [MARCA_DO_ACEITE]: '2026-11' }, '2026-12')).toBe(false)
    expect(aceiteEmDia({}, '2026-12')).toBe(false)
    expect(aceiteEmDia(null, '2026-12')).toBe(false)
    expect(aceiteEmDia(undefined, '2026-12')).toBe(false)
  })
  it('o tablet nunca precisa aceitar; os demais precisam quando a marca falta ou é de outra versão', () => {
    expect(precisaAceitar({}, true, '2026-12')).toBe(false)
    expect(precisaAceitar({}, false, '2026-12')).toBe(true)
    expect(precisaAceitar({ [MARCA_DO_ACEITE]: '2026-11' }, false, '2026-12')).toBe(true)
    expect(precisaAceitar({ [MARCA_DO_ACEITE]: '2026-12' }, false, '2026-12')).toBe(false)
  })
  it('só o booleano true conta como marcado', () => {
    expect(marcouAceite(true)).toBe(true)
    for (const v of [false, 'true', 1, null, undefined, {}]) expect(marcouAceite(v)).toBe(false)
  })
})
