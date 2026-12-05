import { describe, expect, it } from 'vitest'
import { abaInicial, acoesDaAba, ehAba } from './abas'

describe('abas do veículo', () => {
  it('sem nada ou com valor inválido, abre no Resumo', () => {
    expect(abaInicial(undefined)).toBe('resumo')
    expect(abaInicial('qualquer')).toBe('resumo')
    expect(abaInicial(['custos'])).toBe('resumo')
    expect(ehAba('uso')).toBe(true)
    expect(ehAba('Uso')).toBe(false)
  })
  it('?aba= escolhe a aba', () => {
    expect(abaInicial('custos')).toBe('custos')
    expect(abaInicial('manutencao')).toBe('manutencao')
  })
  it('o formulário aberto leva para a aba dele, mesmo com outra ?aba=', () => {
    expect(abaInicial('resumo', 'gasto')).toBe('custos')
    expect(abaInicial(undefined, 'servico')).toBe('manutencao')
    expect(abaInicial(undefined, 'abastecer')).toBe('uso')
    expect(abaInicial(undefined, 'km')).toBe('uso')
  })
  it('o + muda por aba; Resumo não tem', () => {
    expect(acoesDaAba('resumo', 'v1', false)).toEqual([])
    expect(acoesDaAba('custos', 'v1', false)).toEqual([{ rotulo: 'Lançar gasto', href: '/veiculos/v1?gasto=1' }])
    expect(acoesDaAba('manutencao', 'v1', false)).toEqual([{ rotulo: 'Registrar serviço', href: '/veiculos/v1?servico=1' }])
    expect(acoesDaAba('uso', 'v1', false).map((a) => a.rotulo)).toEqual(['Registrar abastecimento', 'Atualizar km'])
    expect(acoesDaAba('uso', 'v1', true)[0].rotulo).toBe('Registrar carga')
  })
})
