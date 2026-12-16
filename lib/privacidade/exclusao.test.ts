import { describe, expect, it } from 'vitest'
import { confirmouExclusao, dataDaExecucao, destinoDaFamilia, DIAS_DE_CARENCIA, diasRestantes, exclusaoAgendada, MARCA_DA_EXCLUSAO, type MembroDaFamilia } from './exclusao'

const m = (userId: string, papel: MembroDaFamilia['papel'], criadoEm: string, nome: string | null = null, dormente?: boolean): MembroDaFamilia => ({ userId, papel, criadoEm, nome, ...(dormente === undefined ? {} : { dormente }) })

describe('exclusaoAgendada', () => {
  it('só vale com a data gravada na conta', () => {
    expect(exclusaoAgendada({ [MARCA_DA_EXCLUSAO]: '2026-12-31T00:00:00Z' })).toBe(true)
    expect(exclusaoAgendada({})).toBe(false)
    expect(exclusaoAgendada(null)).toBe(false)
    expect(exclusaoAgendada({ [MARCA_DA_EXCLUSAO]: true })).toBe(false)
  })
})

describe('carência', () => {
  it('termina 30 dias depois do pedido', () => {
    const agora = new Date('2026-12-05T12:00:00Z')
    expect(dataDaExecucao(agora).toISOString()).toBe('2027-01-04T12:00:00.000Z')
    expect(DIAS_DE_CARENCIA).toBe(30)
  })
  it('conta os dias que faltam, arredondando para cima e sem passar de zero', () => {
    const agora = new Date('2026-12-05T12:00:00Z')
    expect(diasRestantes('2027-01-04T12:00:00Z', agora)).toBe(30)
    expect(diasRestantes('2026-12-05T18:00:00Z', agora)).toBe(1)
    expect(diasRestantes('2026-12-01T00:00:00Z', agora)).toBe(0)
    expect(diasRestantes('não é data', agora)).toBe(0)
  })
})

describe('destinoDaFamilia', () => {
  it('sem família', () => {
    expect(destinoDaFamilia('a', [])).toEqual({ tipo: 'sem_familia' })
    expect(destinoDaFamilia('a', [m('b', 'adulto', '1')])).toEqual({ tipo: 'sem_familia' })
  })
  it('com outro adulto, a família segue', () => {
    expect(destinoDaFamilia('a', [m('a', 'adulto', '1'), m('b', 'adulto', '2'), m('c', 'filho', '3')])).toEqual({ tipo: 'familia_segue' })
  })
  it('último adulto: passa ao filho cadastrado há mais tempo (desempata pelo id)', () => {
    const r = destinoDaFamilia('a', [m('a', 'adulto', '1'), m('c2', 'filho', '2026-02', 'Bia'), m('c1', 'filho', '2026-01', 'Caio'), m('t', 'quadro', '0')])
    expect(r).toEqual({ tipo: 'passa_ao_filho', herdeiroId: 'c1', herdeiroNome: 'Caio' })
    const empate = destinoDaFamilia('a', [m('a', 'adulto', '1'), m('z', 'filho', '5'), m('b', 'filho', '5')])
    expect(empate).toMatchObject({ herdeiroId: 'b' })
  })
  it('último adulto, sem filho (só tablet): a família é apagada', () => {
    expect(destinoDaFamilia('a', [m('a', 'adulto', '1'), m('t', 'quadro', '2')])).toEqual({ tipo: 'familia_apagada', filhosSemAcesso: 0 })
  })
})

describe('confirmouExclusao', () => {
  it('aceita a palavra em qualquer caixa e com espaços', () => {
    expect(confirmouExclusao('EXCLUIR')).toBe(true)
    expect(confirmouExclusao('  excluir ')).toBe(true)
    expect(confirmouExclusao('apagar')).toBe(false)
    expect(confirmouExclusao(undefined)).toBe(false)
  })
})

describe('destinoDaFamilia com filho sem acesso (dormente)', () => {
  it('o dormente nunca herda: herda o filho com acesso, mesmo que seja mais novo', () => {
    const r = destinoDaFamilia('a', [m('a', 'adulto', '1'), m('d', 'filho', '2', 'Miguel', true), m('f', 'filho', '3', 'Davi')])
    expect(r).toEqual({ tipo: 'passa_ao_filho', herdeiroId: 'f', herdeiroNome: 'Davi' })
  })
  it('só dormentes: a Família é apagada e conta quantos saem junto', () => {
    const r = destinoDaFamilia('a', [m('a', 'adulto', '1'), m('d1', 'filho', '2', 'Miguel', true), m('d2', 'filho', '3', 'Davi', true)])
    expect(r).toEqual({ tipo: 'familia_apagada', filhosSemAcesso: 2 })
  })
  it('com outro adulto, a Família segue (dormente não muda nada)', () => {
    expect(destinoDaFamilia('a', [m('a', 'adulto', '1'), m('b', 'adulto', '2'), m('d', 'filho', '3', null, true)])).toEqual({ tipo: 'familia_segue' })
  })
})
