// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { abrirComMestra, abrirComRecuperacao, abrirItem, cifrarItem, criarCofre, deBase64, ErroCofre, novaChaveRecuperacao, paraBase64, redefinirMestraComRecuperacao, trocarMestra, type ParamsKdf, type PerfilCofre } from './cripto'

// Parâmetros leves só nos testes (o padrão de verdade usa 64 MiB). Senhas aqui são FALSAS.
const KDF: ParamsKdf = { alg: 'argon2id', m: 1024, t: 1, p: 1 }
const MESTRA = 'frase falsa de teste para o cofre'
const CTX = { casaId: '11111111-1111-4111-8111-111111111111', id: '22222222-2222-4222-8222-222222222222' }

async function novo() {
  return criarCofre(MESTRA, KDF)
}

describe('cripto do cofre', () => {
  it('base64 faz ida e volta', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 251, 255])
    expect([...deBase64(paraBase64(bytes))]).toEqual([...bytes])
  })

  it('cria o cofre, abre com a mestra e cifra/decifra um item (ida e volta)', async () => {
    const { perfil, sessao } = await novo()
    const env = await cifrarItem(sessao, { titulo: 'Netflix', senha: 'x-falsa' }, CTX)
    const aberta = await abrirComMestra(MESTRA, perfil)
    expect(await abrirItem(aberta, env, CTX)).toEqual({ titulo: 'Netflix', senha: 'x-falsa' })
  })

  it('o perfil não contém a mestra, a senha nem texto aberto', async () => {
    const { perfil, chaveRecuperacao } = await novo()
    const tudo = JSON.stringify(perfil)
    expect(tudo).not.toContain(MESTRA)
    expect(tudo).not.toContain(chaveRecuperacao.replace(/-/g, ''))
  })

  it('mestra errada falha com o erro certo', async () => {
    const { perfil } = await novo()
    await expect(abrirComMestra('outra frase qualquer errada', perfil)).rejects.toMatchObject({ codigo: 'mestra_errada' })
  })

  it('a chave de recuperação abre o mesmo cofre (aceita minúsculas, espaços e traços)', async () => {
    const { perfil, chaveRecuperacao, sessao } = await novo()
    const env = await cifrarItem(sessao, { a: 1 }, CTX)
    const solta = chaveRecuperacao.toLowerCase().replace(/-/g, ' ')
    expect(await abrirItem(await abrirComRecuperacao(solta, perfil), env, CTX)).toEqual({ a: 1 })
  })

  it('chave de recuperação errada ou malformada é recusada', async () => {
    const { perfil, chaveRecuperacao } = await novo()
    await expect(abrirComRecuperacao('ABCD-EFGH', perfil)).rejects.toMatchObject({ codigo: 'recuperacao_invalida' })
    const outra = (await novo()).chaveRecuperacao
    await expect(abrirComRecuperacao(outra, perfil)).rejects.toBeInstanceOf(ErroCofre)
    expect(chaveRecuperacao).toMatch(/^([0-9A-Z]{4}-){12}[0-9A-Z]{4}$/)
  })

  it('bloco adulterado falha', async () => {
    const { sessao } = await novo()
    const env = await cifrarItem(sessao, { s: 'segredo-falso' }, CTX)
    const bytes = deBase64(env.blob)
    bytes[0] ^= 1
    await expect(abrirItem(sessao, { ...env, blob: paraBase64(bytes) }, CTX)).rejects.toMatchObject({ codigo: 'bloco_invalido' })
  })

  it('trocar o bloco de um item por outro (id ou casa diferentes) falha (AAD)', async () => {
    const { sessao } = await novo()
    const env = await cifrarItem(sessao, { s: 1 }, CTX)
    await expect(abrirItem(sessao, env, { ...CTX, id: '33333333-3333-4333-8333-333333333333' })).rejects.toBeInstanceOf(ErroCofre)
    await expect(abrirItem(sessao, env, { ...CTX, casaId: '44444444-4444-4444-8444-444444444444' })).rejects.toBeInstanceOf(ErroCofre)
  })

  it('o mesmo conteúdo cifrado duas vezes dá blocos diferentes (IV novo)', async () => {
    const { sessao } = await novo()
    const a = await cifrarItem(sessao, { s: 1 }, CTX)
    const b = await cifrarItem(sessao, { s: 1 }, CTX)
    expect(a.iv).not.toBe(b.iv)
    expect(a.blob).not.toBe(b.blob)
  })

  it('trocar a mestra mantém os itens e invalida a antiga', async () => {
    const { perfil, sessao } = await novo()
    const env = await cifrarItem(sessao, { s: 'ok' }, CTX)
    const novos = await trocarMestra(perfil, MESTRA, 'uma mestra nova e bem diferente', KDF)
    const perfil2: PerfilCofre = { ...perfil, ...novos }
    expect(novos.salt).not.toBe(perfil.salt)
    expect(await abrirItem(await abrirComMestra('uma mestra nova e bem diferente', perfil2), env, CTX)).toEqual({ s: 'ok' })
    await expect(abrirComMestra(MESTRA, perfil2)).rejects.toMatchObject({ codigo: 'mestra_errada' })
  })

  it('trocar a mestra exige a mestra atual certa', async () => {
    const { perfil } = await novo()
    await expect(trocarMestra(perfil, 'errada errada errada', 'nova nova nova nova', KDF)).rejects.toMatchObject({ codigo: 'mestra_errada' })
  })

  it('esqueci a mestra: a recuperação define uma nova e os itens continuam abrindo', async () => {
    const { perfil, chaveRecuperacao, sessao } = await novo()
    const env = await cifrarItem(sessao, { s: 'ok' }, CTX)
    const novos = await redefinirMestraComRecuperacao(perfil, chaveRecuperacao, 'mestra redefinida pela recuperacao', KDF)
    const perfil2: PerfilCofre = { ...perfil, ...novos }
    expect(await abrirItem(await abrirComMestra('mestra redefinida pela recuperacao', perfil2), env, CTX)).toEqual({ s: 'ok' })
  })

  it('nova chave de recuperação: a antiga deixa de valer e a nova abre', async () => {
    const { perfil, chaveRecuperacao, sessao } = await novo()
    const env = await cifrarItem(sessao, { s: 'ok' }, CTX)
    const nova = await novaChaveRecuperacao(perfil, MESTRA)
    const perfil2: PerfilCofre = { ...perfil, vkRecuperacao: nova.vkRecuperacao }
    await expect(abrirComRecuperacao(chaveRecuperacao, perfil2)).rejects.toMatchObject({ codigo: 'recuperacao_invalida' })
    expect(await abrirItem(await abrirComRecuperacao(nova.chaveRecuperacao, perfil2), env, CTX)).toEqual({ s: 'ok' })
  })

  it('formato desconhecido é recusado', async () => {
    const { perfil } = await novo()
    await expect(abrirComMestra(MESTRA, { ...perfil, formato: 99 })).rejects.toMatchObject({ codigo: 'formato' })
  })

  it('a chave do cofre na sessão não é extraível', async () => {
    const { sessao } = await novo()
    expect(sessao.vk.extractable).toBe(false)
    await expect(globalThis.crypto.subtle.exportKey('raw', sessao.vk)).rejects.toBeDefined()
  })
})
