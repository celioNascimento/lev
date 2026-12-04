import { describe, expect, it } from 'vitest'
import { validarAno, validarApelidoVeiculo, validarCombustivel, validarDataCompra, validarMarca, validarModelo, validarPlaca, validarTipoVeiculo, validarValorCompra } from './validar'

describe('validarApelidoVeiculo', () => {
  it('limpa espaços e exige texto', () => {
    expect(validarApelidoVeiculo('  Carro   da família ')).toEqual({ ok: true, valor: 'Carro da família' })
    expect(validarApelidoVeiculo('  ').ok).toBe(false)
    expect(validarApelidoVeiculo(undefined).ok).toBe(false)
  })
  it('limita a 40 letras', () => {
    expect(validarApelidoVeiculo('a'.repeat(41)).ok).toBe(false)
    expect(validarApelidoVeiculo('a'.repeat(40)).ok).toBe(true)
  })
})

describe('validarTipoVeiculo', () => {
  it('aceita carro e moto', () => {
    expect(validarTipoVeiculo('moto')).toEqual({ ok: true, valor: 'moto' })
    expect(validarTipoVeiculo('barco').ok).toBe(false)
  })
})

describe('marca, modelo e ano', () => {
  it('são opcionais', () => {
    expect(validarMarca('')).toEqual({ ok: true, valor: null })
    expect(validarModelo(undefined)).toEqual({ ok: true, valor: null })
    expect(validarAno('')).toEqual({ ok: true, valor: null })
  })
  it('limpam o texto e respeitam o limite', () => {
    expect(validarMarca(' Fiat ')).toEqual({ ok: true, valor: 'Fiat' })
    expect(validarMarca('a'.repeat(41)).ok).toBe(false)
    expect(validarModelo('a'.repeat(61)).ok).toBe(false)
  })
  it('ano aceita número ou texto entre 1950 e 2100', () => {
    expect(validarAno('2021')).toEqual({ ok: true, valor: 2021 })
    expect(validarAno(1950)).toEqual({ ok: true, valor: 1950 })
    expect(validarAno(1949).ok).toBe(false)
    expect(validarAno('20x1').ok).toBe(false)
    expect(validarAno(2020.5).ok).toBe(false)
  })
})

describe('validarPlaca', () => {
  it('guarda sem traço e em maiúsculas', () => {
    expect(validarPlaca('abc-1234')).toEqual({ ok: true, valor: 'ABC1234' })
    expect(validarPlaca(' abc1d23 ')).toEqual({ ok: true, valor: 'ABC1D23' })
  })
  it('vazia = sem placa; formato errado é recusado', () => {
    expect(validarPlaca('')).toEqual({ ok: true, valor: null })
    expect(validarPlaca('AB-123').ok).toBe(false)
    expect(validarPlaca('1234ABC').ok).toBe(false)
    expect(validarPlaca(12345).ok).toBe(false)
  })
})

describe('validarCombustivel', () => {
  it('opcional, da lista', () => {
    expect(validarCombustivel('')).toEqual({ ok: true, valor: null })
    expect(validarCombustivel('flex')).toEqual({ ok: true, valor: 'flex' })
    expect(validarCombustivel('agua').ok).toBe(false)
  })
})

describe('validarValorCompra', () => {
  it('aceita o formato brasileiro e vazio', () => {
    expect(validarValorCompra('45.000,50')).toEqual({ ok: true, valor: 45000.5 })
    expect(validarValorCompra('')).toEqual({ ok: true, valor: null })
  })
  it('recusa zero e negativo', () => {
    expect(validarValorCompra('0').ok).toBe(false)
    expect(validarValorCompra(-10).ok).toBe(false)
  })
})

describe('validarDataCompra', () => {
  it('opcional, AAAA-MM-DD real', () => {
    expect(validarDataCompra('')).toEqual({ ok: true, valor: null })
    expect(validarDataCompra('2024-02-29')).toEqual({ ok: true, valor: '2024-02-29' })
    expect(validarDataCompra('2023-02-29').ok).toBe(false)
    expect(validarDataCompra('10/01/2024').ok).toBe(false)
  })
})
