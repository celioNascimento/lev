// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { codigoDaChavePublica } from './codigo'
import { criarCofre, paraBase64 } from './cripto'
import { aguardandoLiberacao, familiaAtivada, nomeDoMembro, semCofre, situacaoDaFamilia, textoAvisoSaida, type MembroCofre } from './familia'

const m = (sobre: Partial<MembroCofre>): MembroCofre => ({ userId: 'u', nome: 'Fulano', chavePublica: 'AAAA', liberado: false, souEu: false, ...sobre })

describe('código de conferência', () => {
  it('são 4 palavras de 4 letras, sempre as mesmas para a mesma chave', async () => {
    const chave = paraBase64(new Uint8Array(65).fill(7))
    const codigo = await codigoDaChavePublica(chave)
    expect(codigo).toMatch(/^([bdfgjklmnprstvzx][aeio]){2}( ([bdfgjklmnprstvzx][aeio]){2}){3}$/)
    expect(await codigoDaChavePublica(chave)).toBe(codigo)
  })

  it('chaves diferentes dão códigos diferentes (e o código usa só a chave pública)', async () => {
    const a = await criarCofre('frase falsa de teste para o cofre', { alg: 'argon2id', m: 1024, t: 1, p: 1 })
    const b = await criarCofre('outra frase falsa de teste do cofre', { alg: 'argon2id', m: 1024, t: 1, p: 1 })
    const ca = await codigoDaChavePublica(a.perfil.chavePublica)
    const cb = await codigoDaChavePublica(b.perfil.chavePublica)
    expect(ca).not.toBe(cb)
    // Um bit diferente na chave muda o código.
    const bytes = new Uint8Array(65).fill(7)
    const mexida = new Uint8Array(bytes)
    mexida[10] ^= 1
    expect(await codigoDaChavePublica(paraBase64(mexida))).not.toBe(await codigoDaChavePublica(paraBase64(bytes)))
  })
})

describe('regras da família', () => {
  it('situação: liberado, aguardando ou inativa (opcional, começa desligada)', () => {
    const eu = m({ souEu: true, liberado: false })
    expect(situacaoDaFamilia({ chave: null, membros: [eu, m({})] })).toBe('inativa')
    expect(situacaoDaFamilia({ chave: null, membros: [eu, m({ liberado: true })] })).toBe('aguardando')
    expect(situacaoDaFamilia({ chave: { envelope: 'x', dePublica: 'y' }, membros: [m({ souEu: true, liberado: true })] })).toBe('liberado')
    expect(familiaAtivada([eu])).toBe(false)
  })

  it('aguardando liberação só lista quem tem cofre e ainda não foi liberado (nunca eu)', () => {
    const lista = [m({ userId: 'eu', souEu: true, liberado: true }), m({ userId: 'g' }), m({ userId: 'f', chavePublica: null }), m({ userId: 'l', liberado: true })]
    expect(aguardandoLiberacao(lista).map((x) => x.userId)).toEqual(['g'])
    expect(semCofre(lista).map((x) => x.userId)).toEqual(['f'])
  })

  it('nome vazio vira texto neutro; o aviso de saída cita a pessoa e a data', () => {
    expect(nomeDoMembro({ nome: null })).toBe('Pessoa sem nome')
    expect(nomeDoMembro({ nome: '  Gih ' })).toBe('Gih')
    expect(textoAvisoSaida({ nome: 'Gih', saiuEm: '2026-12-05T15:00:00Z' })).toBe('Gih saiu da Família em 05/12 e tinha acesso às senhas compartilhadas. Troque as senhas importantes.')
    expect(textoAvisoSaida({ nome: null, saiuEm: '2026-12-05T15:00:00Z' })).toMatch(/^Uma pessoa saiu/)
  })
})
