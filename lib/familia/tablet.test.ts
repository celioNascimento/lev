import { describe, expect, it } from 'vitest'
import { codigoDoTabletDosBytes, gerarCodigoDoTablet, gerarSenhaDoTablet, gerarSufixoDoTablet, hashDoCodigoDoTablet } from './codigo'
import {
  codigoDoTabletComFormatoValido,
  ehContaDeTablet,
  estadoDoCodigo,
  formatarCodigoDoTablet,
  loginDoTablet,
  normalizarCodigoDoTablet,
  prazoDoCodigoDoTablet,
  rotuloDoPrazoDoCodigo,
  validarNomeDoTablet,
  vagasDeTablet,
} from './tablet'

const agora = new Date('2026-12-04T12:00:00Z')

describe('estadoDoCodigo e prazo', () => {
  const base = { expiraEm: '2026-12-04T12:10:00Z', usadoEm: null, revogadoEm: null }
  it('ativo, usado, revogado e expirado', () => {
    expect(estadoDoCodigo(base, agora)).toBe('ativo')
    expect(estadoDoCodigo({ ...base, usadoEm: '2026-12-04T12:01:00Z' }, agora)).toBe('usado')
    expect(estadoDoCodigo({ ...base, revogadoEm: '2026-12-04T12:01:00Z' }, agora)).toBe('revogado')
    expect(estadoDoCodigo({ ...base, expiraEm: '2026-12-04T11:59:59Z' }, agora)).toBe('expirado')
  })
  it('vale 10 minutos', () => expect(prazoDoCodigoDoTablet(agora).toISOString()).toBe('2026-12-04T12:10:00.000Z'))
  it('rotula os minutos que faltam', () => {
    expect(rotuloDoPrazoDoCodigo('2026-12-04T12:10:00Z', agora)).toBe('Vale por mais 10 min')
    expect(rotuloDoPrazoDoCodigo('2026-12-04T12:00:30Z', agora)).toBe('Vale por menos de 1 min')
  })
})

describe('código do tablet', () => {
  it('tem 8 caracteres do alfabeto e é diferente a cada vez', () => {
    const a = gerarCodigoDoTablet()
    expect(codigoDoTabletComFormatoValido(a)).toBe(true)
    expect(a).toHaveLength(8)
    expect(a).not.toBe(gerarCodigoDoTablet())
  })
  it('é montado só com letras e números sem confusão', () => {
    expect(codigoDoTabletDosBytes(new Uint8Array(8))).toBe('A'.repeat(8))
    expect(codigoDoTabletComFormatoValido('0'.repeat(8))).toBe(false)
    expect(codigoDoTabletComFormatoValido('CURTO')).toBe(false)
    expect(codigoDoTabletComFormatoValido(123)).toBe(false)
    expect(codigoDoTabletComFormatoValido('ABCDEFGHJ')).toBe(false)
  })
  it('aceita o código digitado com traço, espaço e minúsculas', () => {
    expect(normalizarCodigoDoTablet(' abcd-efgh ')).toBe('ABCDEFGH')
    expect(codigoDoTabletComFormatoValido('abcd-efgh')).toBe(true)
    expect(formatarCodigoDoTablet('ABCDEFGH')).toBe('ABCD-EFGH')
  })
  it('o hash ignora traço, caixa e espaços e tem 64 caracteres', () => {
    const h = hashDoCodigoDoTablet('ABCDEFGH')
    expect(h).toHaveLength(64)
    expect(hashDoCodigoDoTablet(' abcd-efgh ')).toBe(h)
    expect(hashDoCodigoDoTablet('ABCDEFGJ')).not.toBe(h)
  })
})

describe('nome, vagas e conta do tablet', () => {
  it('o nome é obrigatório e tem limite', () => {
    expect(validarNomeDoTablet('  Tablet   da sala ')).toEqual({ ok: true, valor: 'Tablet da sala' })
    expect(validarNomeDoTablet('  ').ok).toBe(false)
    expect(validarNomeDoTablet(undefined).ok).toBe(false)
    expect(validarNomeDoTablet('x'.repeat(31)).ok).toBe(false)
  })
  it('até 3 tablets contando os códigos esperando', () => {
    expect(vagasDeTablet(0, 0)).toBe(3)
    expect(vagasDeTablet(1, 1)).toBe(1)
    expect(vagasDeTablet(3, 0)).toBe(0)
    expect(vagasDeTablet(2, 2)).toBe(0)
  })
  it('login interno e marcador da conta', () => {
    expect(loginDoTablet('K3X9M2QP')).toBe('tablet.k3x9m2qp@familia.lev.invalid')
    expect(ehContaDeTablet({ tablet: true })).toBe(true)
    expect(ehContaDeTablet({ tablet: 'sim' })).toBe(false)
    expect(ehContaDeTablet({ trocar_senha: true })).toBe(false)
    expect(ehContaDeTablet(null)).toBe(false)
    expect(ehContaDeTablet(undefined)).toBe(false)
  })
  it('sufixo e senha aleatórios, a senha longa', () => {
    expect(gerarSufixoDoTablet()).toHaveLength(8)
    const s = gerarSenhaDoTablet()
    expect(s).toHaveLength(64)
    expect(s).not.toBe(gerarSenhaDoTablet())
  })
})
