import { describe, expect, it } from 'vitest'
import { validarMesPrevisto, validarNomeItem, validarNomeProjeto, validarNotaMes, validarObservacaoProjeto, validarStatusProjeto, validarTipoProjeto } from './validar'

describe('validação de projetos', () => {
  it('nome do projeto: limpa espaços e recusa vazio e longo', () => {
    expect(validarNomeProjeto('  Reforma   do banheiro ')).toEqual({ ok: true, valor: 'Reforma do banheiro' })
    expect(validarNomeProjeto('   ').ok).toBe(false)
    expect(validarNomeProjeto(undefined).ok).toBe(false)
    expect(validarNomeProjeto('x'.repeat(61)).ok).toBe(false)
    expect(validarNomeProjeto('x'.repeat(60)).ok).toBe(true)
  })
  it('nome do item: mesmas regras', () => {
    expect(validarNomeItem(' Pintura ')).toEqual({ ok: true, valor: 'Pintura' })
    expect(validarNomeItem('').ok).toBe(false)
    expect(validarNomeItem('x'.repeat(61)).ok).toBe(false)
  })
  it('tipo e situação só aceitam os valores conhecidos', () => {
    expect(validarTipoProjeto('obra')).toEqual({ ok: true, valor: 'obra' })
    expect(validarTipoProjeto('casa').ok).toBe(false)
    expect(validarStatusProjeto('andando')).toEqual({ ok: true, valor: 'andando' })
    expect(validarStatusProjeto('parado').ok).toBe(false)
  })
  it('observação: vazia vira nula e passa de 2000 letras é recusada', () => {
    expect(validarObservacaoProjeto(undefined)).toEqual({ ok: true, valor: null })
    expect(validarObservacaoProjeto('   ')).toEqual({ ok: true, valor: null })
    expect(validarObservacaoProjeto(' texto ')).toEqual({ ok: true, valor: 'texto' })
    expect(validarObservacaoProjeto('x'.repeat(2000)).ok).toBe(true)
    expect(validarObservacaoProjeto('x'.repeat(2001)).ok).toBe(false)
    expect(validarObservacaoProjeto(5).ok).toBe(false)
  })
  it('nota do mês: vazia vira nula, até 1000 letras', () => {
    expect(validarNotaMes('  ')).toEqual({ ok: true, valor: null })
    expect(validarNotaMes(' Comprar o piso ')).toEqual({ ok: true, valor: 'Comprar o piso' })
    expect(validarNotaMes('x'.repeat(1000)).ok).toBe(true)
    expect(validarNotaMes('x'.repeat(1001)).ok).toBe(false)
    expect(validarNotaMes(3).ok).toBe(false)
  })
  it('mês previsto: AAAA-MM entre 2020 e 2100', () => {
    expect(validarMesPrevisto('2027-03')).toEqual({ ok: true, valor: '2027-03' })
    expect(validarMesPrevisto('2027-13').ok).toBe(false)
    expect(validarMesPrevisto('2019-12').ok).toBe(false)
    expect(validarMesPrevisto('2101-01').ok).toBe(false)
    expect(validarMesPrevisto(202703).ok).toBe(false)
  })
})
