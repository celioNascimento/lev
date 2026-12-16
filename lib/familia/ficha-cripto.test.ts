// @vitest-environment node
import { randomBytes } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { abrirSensivel, cifrarSensivel, ErroFicha, lerChavesDaFicha, precisaRecifrar, VARIAVEL_DAS_CHAVES } from './ficha-cripto'
import { FICHA_VAZIA_SENSIVEL, type FichaSensivel } from './ficha-filho'

// Chaves FALSAS, geradas na hora, só para os testes.
const nova = () => randomBytes(32).toString('base64')
const env = (v: string) => ({ [VARIAVEL_DAS_CHAVES]: v })
const CTX = { casaId: '11111111-1111-4111-8111-111111111111', filhoId: '22222222-2222-4222-8222-222222222222' }
const DADOS: FichaSensivel = { ...FICHA_VAZIA_SENSIVEL, localNascimento: 'Londrina', alergias: 'amendoim-falso', memorias: 'primeiro passo' }

describe('lerChavesDaFicha', () => {
  it('lê uma chave e a usa como atual', () => {
    const c = lerChavesDaFicha(env(`1:${nova()}`))
    expect(c.atual).toBe(1)
  })
  it('com várias, a de maior número é a atual', () => {
    const c = lerChavesDaFicha(env(`1:${nova()}, 3:${nova()},2:${nova()}`))
    expect(c.atual).toBe(3)
    expect([...c.porVersao.keys()].sort()).toEqual([1, 2, 3])
  })
  it('ausente, malformada, curta ou repetida falha sem vazar a chave', () => {
    const k = nova()
    expect(() => lerChavesDaFicha({})).toThrowError(expect.objectContaining({ codigo: 'chave_ausente' }))
    expect(() => lerChavesDaFicha(env(' '))).toThrowError(expect.objectContaining({ codigo: 'chave_ausente' }))
    expect(() => lerChavesDaFicha(env(k))).toThrowError(expect.objectContaining({ codigo: 'chave_invalida' }))
    expect(() => lerChavesDaFicha(env(`1:${randomBytes(16).toString('base64')}`))).toThrowError(expect.objectContaining({ codigo: 'chave_invalida' }))
    expect(() => lerChavesDaFicha(env(`1:${k},1:${nova()}`))).toThrowError(expect.objectContaining({ codigo: 'chave_invalida' }))
    expect(() => lerChavesDaFicha(env(`0:${k}`))).toThrowError(expect.objectContaining({ codigo: 'chave_invalida' }))
    try {
      lerChavesDaFicha(env(`1:${k},1:${k}`))
    } catch (e) {
      expect(String((e as Error).message) + String((e as Error).stack)).not.toContain(k)
    }
  })
})

describe('cifrar e abrir', () => {
  const chaves = lerChavesDaFicha(env(`1:${nova()}`))

  it('faz ida e volta', () => {
    const c = cifrarSensivel(chaves, DADOS, CTX)
    expect(c.versao).toBe(1)
    expect(abrirSensivel(chaves, c, CTX)).toEqual(DADOS)
  })
  it('o texto cifrado não contém o conteúdo e muda a cada vez', () => {
    const a = cifrarSensivel(chaves, DADOS, CTX)
    const b = cifrarSensivel(chaves, DADOS, CTX)
    expect(a.texto).not.toContain('amendoim')
    expect(a.texto).not.toContain('Londrina')
    expect(a.texto).not.toEqual(b.texto)
  })
  it('adulterar o bloco falha', () => {
    const c = cifrarSensivel(chaves, DADOS, CTX)
    const [iv, corpo] = c.texto.split('.')
    const b = Buffer.from(corpo, 'base64url')
    b[0] ^= 1
    expect(() => abrirSensivel(chaves, { ...c, texto: `${iv}.${b.toString('base64url')}` }, CTX)).toThrowError(expect.objectContaining({ codigo: 'bloco_invalido' }))
  })
  it('o bloco de uma criança ou casa não abre em outra linha', () => {
    const c = cifrarSensivel(chaves, DADOS, CTX)
    expect(() => abrirSensivel(chaves, c, { ...CTX, filhoId: '33333333-3333-4333-8333-333333333333' })).toThrow(ErroFicha)
    expect(() => abrirSensivel(chaves, c, { ...CTX, casaId: '33333333-3333-4333-8333-333333333333' })).toThrow(ErroFicha)
  })
  it('lixo e formatos errados dão bloco_invalido', () => {
    for (const texto of ['', 'abc', 'a.b.c', 'AAAA.AAAA']) {
      expect(() => abrirSensivel(chaves, { versao: 1, texto }, CTX)).toThrowError(expect.objectContaining({ codigo: 'bloco_invalido' }))
    }
  })
  it('chave de outra instalação não abre', () => {
    const c = cifrarSensivel(chaves, DADOS, CTX)
    const outra = lerChavesDaFicha(env(`1:${nova()}`))
    expect(() => abrirSensivel(outra, c, CTX)).toThrowError(expect.objectContaining({ codigo: 'bloco_invalido' }))
  })
})

describe('rotação de chave', () => {
  it('a chave antiga continua abrindo, a nova cifra, e dá para saber o que recifrar', () => {
    const k1 = nova()
    const antigas = lerChavesDaFicha(env(`1:${k1}`))
    const velho = cifrarSensivel(antigas, DADOS, CTX)
    const ambas = lerChavesDaFicha(env(`1:${k1},2:${nova()}`))
    expect(abrirSensivel(ambas, velho, CTX)).toEqual(DADOS)
    expect(precisaRecifrar(velho.versao, ambas)).toBe(true)
    const novo = cifrarSensivel(ambas, DADOS, CTX)
    expect(novo.versao).toBe(2)
    expect(precisaRecifrar(novo.versao, ambas)).toBe(false)
  })
  it('versão sem chave configurada dá chave_desconhecida', () => {
    const c = lerChavesDaFicha(env(`2:${nova()}`))
    expect(() => abrirSensivel(c, { versao: 1, texto: 'x.y' }, CTX)).toThrowError(expect.objectContaining({ codigo: 'chave_desconhecida' }))
  })
})
