import { describe, expect, it } from 'vitest'
import { chaveDoImpacto, ocorrenciasNoMes, podeVerCusto, textoDoImpacto, totalDoCusto, validarCusto } from './custo'

describe('validarCusto', () => {
  it('os dois campos vazios tiram o custo', () => {
    expect(validarCusto({})).toEqual({ ok: true, valor: null })
    expect(validarCusto({ valor: '  ', categoria: ' ' })).toEqual({ ok: true, valor: null })
  })
  it('aceita valor brasileiro e limpa a categoria', () => {
    expect(validarCusto({ valor: '150,50', categoria: '  Lazer ' })).toEqual({ ok: true, valor: { valor: 150.5, categoria: 'Lazer' } })
    expect(validarCusto({ valor: 80, categoria: 'Saúde' })).toEqual({ ok: true, valor: { valor: 80, categoria: 'Saúde' } })
  })
  it('valor exige categoria e categoria exige valor', () => {
    expect(validarCusto({ valor: '10', categoria: '' }).ok).toBe(false)
    expect(validarCusto({ valor: '', categoria: 'Lazer' }).ok).toBe(false)
  })
  it('recusa valor zero, negativo, absurdo e categoria longa ou de tipo errado', () => {
    expect(validarCusto({ valor: '0', categoria: 'Lazer' }).ok).toBe(false)
    expect(validarCusto({ valor: '-5', categoria: 'Lazer' }).ok).toBe(false)
    expect(validarCusto({ valor: '99999999999', categoria: 'Lazer' }).ok).toBe(false)
    expect(validarCusto({ valor: '10', categoria: 'a'.repeat(81) }).ok).toBe(false)
    expect(validarCusto({ valor: '10', categoria: 7 }).ok).toBe(false)
  })
})

describe('ocorrenciasNoMes e totalDoCusto', () => {
  it('sem repetição conta 1 no mês do compromisso e 0 nos outros', () => {
    expect(ocorrenciasNoMes({ dia: '2026-12-20', repete: 'nao', repeteAte: null }, '2026-12')).toBe(1)
    expect(ocorrenciasNoMes({ dia: '2026-12-20', repete: 'nao', repeteAte: null }, '2027-01')).toBe(0)
  })
  it('semanal conta cada semana do mês; respeita o "até"', () => {
    expect(ocorrenciasNoMes({ dia: '2026-12-02', repete: 'semanal', repeteAte: null }, '2026-12')).toBe(5)
    expect(ocorrenciasNoMes({ dia: '2026-12-02', repete: 'semanal', repeteAte: '2026-12-15' }, '2026-12')).toBe(2)
    expect(ocorrenciasNoMes({ dia: '2026-12-02', repete: 'mensal', repeteAte: null }, '2027-02')).toBe(1)
  })
  it('o total vale por ocorrência, com no mínimo uma', () => {
    expect(totalDoCusto(80, 4)).toBe(320)
    expect(totalDoCusto(10.1, 3)).toBe(30.3)
    expect(totalDoCusto(50, 0)).toBe(50)
  })
})

describe('textoDoImpacto', () => {
  it('diz quanto sobra', () => {
    const t = textoDoImpacto('Lazer', '2026-12', 100, { vezes: 1, total: 100, teto: 500, restanteAposValor: 120, cabe: true })
    expect(t).toHaveLength(1)
    expect(t[0]).toContain('sobram')
    expect(t[0]).toContain('Lazer')
    expect(t[0]).toContain('dezembro')
  })
  it('diz quanto passa', () => {
    const t = textoDoImpacto('Lazer', '2026-12', 100, { vezes: 1, total: 100, teto: 500, restanteAposValor: -30, cabe: false })
    expect(t[0]).toContain('passa')
    expect(t[0]).not.toContain('-')
  })
  it('categoria sem teto não promete conta', () => {
    const t = textoDoImpacto('Lazer', '2026-12', 100, { vezes: 1, total: 100, teto: null, restanteAposValor: null, cabe: null })
    expect(t[0]).toContain('não tem orçamento')
  })
  it('compromisso que repete mostra a conta por ocorrência', () => {
    const t = textoDoImpacto('Saúde', '2026-12', 80, { vezes: 4, total: 320, teto: 400, restanteAposValor: 80, cabe: true })
    expect(t).toHaveLength(2)
    expect(t[0]).toContain('× 4 vezes')
  })
})

describe('chave e papel', () => {
  it('chave junta compromisso e mês', () => expect(chaveDoImpacto('abc', '2026-12')).toBe('abc|2026-12'))
  it('só adulto vê o custo', () => {
    expect(podeVerCusto('adulto')).toBe(true)
    expect(podeVerCusto('filho')).toBe(false)
    expect(podeVerCusto('quadro')).toBe(false)
  })
})
