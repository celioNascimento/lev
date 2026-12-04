import { describe, expect, it } from 'vitest'
import { codigoDosBytes, gerarCodigo, hashDoCodigo } from './codigo'
import { codigoComFormatoValido, estadoDoConvite, linkDoConvite, prazoDoConvite, rotuloDoPrazo, validarAceite, validarNomeDoConvidado } from './convite'

const agora = new Date('2026-12-04T12:00:00Z')

describe('estadoDoConvite', () => {
  const base = { expiraEm: '2026-12-06T12:00:00Z', usadoEm: null, revogadoEm: null }
  it('ativo, usado, revogado e expirado', () => {
    expect(estadoDoConvite(base, agora)).toBe('ativo')
    expect(estadoDoConvite({ ...base, usadoEm: '2026-12-04T13:00:00Z' }, agora)).toBe('usado')
    expect(estadoDoConvite({ ...base, revogadoEm: '2026-12-04T13:00:00Z' }, agora)).toBe('revogado')
    expect(estadoDoConvite({ ...base, expiraEm: '2026-12-04T11:59:59Z' }, agora)).toBe('expirado')
  })
})

describe('prazo', () => {
  it('vale 48 h', () => expect(prazoDoConvite(agora).toISOString()).toBe('2026-12-06T12:00:00.000Z'))
  it('rotula as horas que faltam', () => {
    expect(rotuloDoPrazo('2026-12-06T12:00:00Z', agora)).toBe('Vale por mais 48 h')
    expect(rotuloDoPrazo('2026-12-04T12:30:00Z', agora)).toBe('Vale por menos de 1 h')
  })
})

describe('código', () => {
  it('tem 20 caracteres do alfabeto e é diferente a cada vez', () => {
    const a = gerarCodigo()
    expect(codigoComFormatoValido(a)).toBe(true)
    expect(a).not.toBe(gerarCodigo())
  })
  it('é montado só com letras e números sem confusão', () => {
    expect(codigoDosBytes(new Uint8Array(20))).toBe('A'.repeat(20))
    expect(codigoComFormatoValido('0'.repeat(20))).toBe(false)
    expect(codigoComFormatoValido('curto')).toBe(false)
    expect(codigoComFormatoValido(123)).toBe(false)
  })
  it('o hash ignora caixa e espaços e tem 64 caracteres', () => {
    const h = hashDoCodigo('ABCDEFGHJKLMNPQRSTUV')
    expect(h).toHaveLength(64)
    expect(hashDoCodigo(' abcdefghjklmnpqrstuv ')).toBe(h)
  })
})

describe('validação', () => {
  it('nome do convidado', () => {
    expect(validarNomeDoConvidado('  Ana  Paula ')).toEqual({ ok: true, valor: 'Ana Paula' })
    expect(validarNomeDoConvidado('').ok).toBe(false)
    expect(validarNomeDoConvidado('x'.repeat(31)).ok).toBe(false)
  })
  it('aceite exige nome, e-mail certo e senha igual nas duas vezes', () => {
    const ok = { nome: 'Ana', email: ' ANA@Exemplo.com ', senha: 'senha-bem-longa', confirmacao: 'senha-bem-longa' }
    expect(validarAceite(ok)).toEqual({ ok: true, valor: { nome: 'Ana', email: 'ana@exemplo.com', senha: 'senha-bem-longa' } })
    expect(validarAceite({ ...ok, nome: '' }).ok).toBe(false)
    expect(validarAceite({ ...ok, email: 'ana' }).ok).toBe(false)
    expect(validarAceite({ ...ok, senha: 'curta', confirmacao: 'curta' }).ok).toBe(false)
    expect(validarAceite({ ...ok, confirmacao: 'outra-senha-longa' }).ok).toBe(false)
  })
})

describe('link', () => {
  it('junta a origem e o código sem barra dupla', () => expect(linkDoConvite('https://lev.app/', 'ABC')).toBe('https://lev.app/convite/ABC'))
})
