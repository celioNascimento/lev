import { describe, expect, it } from 'vitest'
import { aniversarioDoNascimento, FICHA_VAZIA_SENSIVEL, idadeEmAnos, LIMITES, sensivelParaOFilho, validarFicha } from './ficha-filho'

const HOJE = new Date(Date.UTC(2026, 11, 16))

describe('validarFicha', () => {
  it('ficha vazia é válida e tudo vira nulo', () => {
    const r = validarFicha({}, HOJE)
    expect(r).toMatchObject({ ok: true })
    if (r.ok) {
      expect(Object.values(r.aberta).every((v) => v === null)).toBe(true)
      expect(Object.values(r.sensivel).every((v) => v === null)).toBe(true)
    }
  })

  it('apara espaços, troca vazio por nulo e tira caracteres de controle', () => {
    const r = validarFicha({ aberta: { apelido: '  Mi\u0000guel ', escola: '   ' }, sensivel: { memorias: ' primeiro passo\nna praia ' } }, HOJE)
    expect(r).toMatchObject({ ok: true, aberta: { apelido: 'Miguel', escola: null }, sensivel: { memorias: 'primeiro passo\nna praia' } })
  })

  it('aceita ficha completa', () => {
    const r = validarFicha({
      aberta: { apelido: 'Davi', nascimento: '2019-05-10', escola: 'Escola X', serie: '1º ano', turno: 'tarde', professor: 'Ana', contatoEscola: '(43) 0000-0000' },
      sensivel: { localNascimento: 'Londrina', tipoSanguineo: 'O+', alergias: 'nenhuma conhecida', plano: 'Plano Y', pediatra: 'Dra. Z', memorias: 'x' },
    }, HOJE)
    expect(r.ok).toBe(true)
  })

  it('recusa entrada que não é objeto e campos que não são texto', () => {
    expect(validarFicha(null, HOJE)).toMatchObject({ ok: false })
    expect(validarFicha('x', HOJE)).toMatchObject({ ok: false })
    expect(validarFicha({ aberta: { escola: 12 } }, HOJE)).toMatchObject({ ok: false })
  })

  it('respeita os limites de tamanho', () => {
    expect(validarFicha({ aberta: { apelido: 'a'.repeat(LIMITES.apelido) } }, HOJE).ok).toBe(true)
    expect(validarFicha({ aberta: { apelido: 'a'.repeat(LIMITES.apelido + 1) } }, HOJE).ok).toBe(false)
    expect(validarFicha({ sensivel: { memorias: 'a'.repeat(LIMITES.memorias + 1) } }, HOJE).ok).toBe(false)
  })

  it('valida o nascimento: data real, não futura, não velha demais', () => {
    expect(validarFicha({ aberta: { nascimento: '2019-02-30' } }, HOJE).ok).toBe(false)
    expect(validarFicha({ aberta: { nascimento: '10/05/2019' } }, HOJE).ok).toBe(false)
    expect(validarFicha({ aberta: { nascimento: '2027-01-01' } }, HOJE).ok).toBe(false)
    expect(validarFicha({ aberta: { nascimento: '1980-01-01' } }, HOJE).ok).toBe(false)
    expect(validarFicha({ aberta: { nascimento: '2026-12-16' } }, HOJE).ok).toBe(true)
  })

  it('turno e tipo sanguíneo só da lista', () => {
    expect(validarFicha({ aberta: { turno: 'madrugada' } }, HOJE).ok).toBe(false)
    expect(validarFicha({ sensivel: { tipoSanguineo: 'C+' } }, HOJE).ok).toBe(false)
    expect(validarFicha({ aberta: { turno: 'manha' }, sensivel: { tipoSanguineo: 'AB-' } }, HOJE).ok).toBe(true)
  })

  it('campos desconhecidos são ignorados (não vão para a ficha)', () => {
    const r = validarFicha({ aberta: { cpf: '000' }, sensivel: { senha: 'x' }, outro: 1 }, HOJE)
    expect(r.ok && JSON.stringify(r)).not.toContain('cpf')
  })
})

describe('idadeEmAnos', () => {
  it('conta só depois do aniversário', () => {
    expect(idadeEmAnos('2019-12-17', HOJE)).toBe(6)
    expect(idadeEmAnos('2019-12-16', HOJE)).toBe(7)
  })
})

describe('sensivelParaOFilho', () => {
  const s = { ...FICHA_VAZIA_SENSIVEL, localNascimento: 'Londrina', tipoSanguineo: 'A+' as const, alergias: 'x', plano: 'p', pediatra: 'd', memorias: 'm' }
  it('sem liberação, esconde a saúde e mantém local e memórias', () => {
    expect(sensivelParaOFilho(s, false)).toEqual({ ...s, tipoSanguineo: null, alergias: null, plano: null, pediatra: null })
  })
  it('liberada, mostra tudo', () => {
    expect(sensivelParaOFilho(s, true)).toEqual(s)
  })
})

describe('aniversarioDoNascimento', () => {
  it('quebra AAAA-MM-DD em dia, mês e ano', () => {
    expect(aniversarioDoNascimento('2020-06-06')).toEqual({ dia: 6, mes: 6, ano: 2020 })
  })
  it('vazio ou fora do formato tira a data', () => {
    expect(aniversarioDoNascimento('')).toBeNull()
    expect(aniversarioDoNascimento(null)).toBeNull()
    expect(aniversarioDoNascimento('06/06/2020')).toBeNull()
  })
})
