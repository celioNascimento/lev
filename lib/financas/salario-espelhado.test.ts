import { describe, expect, it } from 'vitest'
import { classificar } from './classificar'
import { entradasEspelhoDeSalario, type LancamentoParaPar } from './salario-espelhado'
import type { TransacaoBruta } from './tipos'

const SANTANDER = 'conta-santander'
const NUBANK = 'conta-nubank'

const salario = (id: string, valor: number, data: string): LancamentoParaPar => ({ id, contaId: SANTANDER, contaTipo: 'BANK', valor, data, categoria: 'Salary' })
const transf = (id: string, valor: number, data: string): LancamentoParaPar => ({ id, contaId: NUBANK, contaTipo: 'BANK', valor, data, categoria: 'Same person transfer' })

describe('entradasEspelhoDeSalario', () => {
  it('pareia a transferência com o salário de mesmo valor no mesmo dia', () => {
    const r = entradasEspelhoDeSalario([salario('s1', 3022.83, '2026-09-30T12:00:00-03:00'), transf('n1', 3022.83, '2026-09-30T15:00:00-03:00')])
    expect([...r]).toEqual(['n1'])
  })

  it('pareia uma transferência com a soma de dois créditos de salário (salário + 13º)', () => {
    const r = entradasEspelhoDeSalario([
      salario('s1', 1673.34, '2026-11-28T10:00:00-03:00'),
      salario('s2', 3102.11, '2026-11-28T10:00:00-03:00'),
      transf('n1', 4775.45, '2026-11-29T09:00:00-03:00'),
    ])
    expect(r.has('n1')).toBe(true)
  })

  it('aceita a transferência alguns dias depois (fim de semana)', () => {
    expect(entradasEspelhoDeSalario([salario('s1', 1439.11, '2026-12-15T08:00:00-03:00'), transf('n1', 1439.11, '2026-12-18T08:00:00-03:00')]).has('n1')).toBe(true)
  })

  it('não pareia fora da janela de dias', () => {
    expect(entradasEspelhoDeSalario([salario('s1', 1000, '2026-12-01T08:00:00-03:00'), transf('n1', 1000, '2026-12-10T08:00:00-03:00')]).size).toBe(0)
  })

  it('não pareia valor diferente nem transferência sem salário (Pix de outra origem fica como está)', () => {
    expect(entradasEspelhoDeSalario([salario('s1', 3000, '2026-10-30T08:00:00-03:00'), transf('n1', 2999.99, '2026-10-30T09:00:00-03:00')]).size).toBe(0)
    expect(entradasEspelhoDeSalario([transf('n1', 271.92, '2026-10-01T09:00:00-03:00')]).size).toBe(0)
  })

  it('um salário só justifica uma transferência', () => {
    const r = entradasEspelhoDeSalario([salario('s1', 500, '2026-10-30T08:00:00-03:00'), transf('n1', 500, '2026-10-30T09:00:00-03:00'), transf('n2', 500, '2026-10-31T09:00:00-03:00')])
    expect([...r]).toEqual(['n1'])
  })

  it('ignora salário na mesma conta, lançamento manual e cartão', () => {
    expect(entradasEspelhoDeSalario([salario('s1', 800, '2026-10-30T08:00:00-03:00'), { ...transf('n1', 800, '2026-10-30T09:00:00-03:00'), contaId: SANTANDER }]).size).toBe(0)
    expect(entradasEspelhoDeSalario([salario('s1', 800, '2026-10-30T08:00:00-03:00'), { ...transf('n1', 800, '2026-10-30T09:00:00-03:00'), manual: true }]).size).toBe(0)
    expect(entradasEspelhoDeSalario([salario('s1', 800, '2026-10-30T08:00:00-03:00'), { ...transf('n1', 800, '2026-10-30T09:00:00-03:00'), contaTipo: 'CREDIT' }]).size).toBe(0)
  })
})

describe('classificar com espelho de salário', () => {
  const base: TransacaoBruta = { id: 'n1', descricao: 'Transferência Recebida|CELIO', valor: 4775.45, tipo: 'CREDIT', data: '2026-11-29T09:00:00-03:00', categoria: 'Same person transfer', contaTipo: 'BANK' }

  it('com marca "É renda" conta como entrada (comportamento de antes)', () => {
    expect(classificar({ ...base, renda: true }).natureza).toBe('entrada')
  })

  it('espelho de salário vence a marca "É renda" e fica como transferência própria', () => {
    expect(classificar({ ...base, renda: true, espelhoSalario: true }).natureza).toBe('transferencia_propria')
  })

  it('espelho de salário vence também a regra de renda por trecho', () => {
    const c = classificar({ ...base, espelhoSalario: true }, [{ grupo: 'Salário', contem: 'celio', natureza: 'renda' }])
    expect(c.natureza).toBe('transferencia_propria')
    expect(c.categoriaRenda).toBeNull()
  })
})
