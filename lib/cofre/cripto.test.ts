// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { abrirChaveDaCasa, abrirComMestra, abrirComRecuperacao, abrirItem, cifrarItem, criarCofre, deBase64, ErroCofre, gerarChaveDaCasa, novaChaveRecuperacao, paraBase64, redefinirMestraComRecuperacao, selarChaveDaCasa, sessaoDaCasa, trocarMestra, type ParamsKdf, type PerfilCofre } from './cripto'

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

describe('chave da família (envelope por ECDH)', () => {
  const CASA = '11111111-1111-4111-8111-111111111111'
  const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  const C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'

  async function duas() {
    const a = await criarCofre(MESTRA, KDF)
    const b = await criarCofre('outra frase falsa para a segunda pessoa', KDF)
    return { a, b }
  }

  it('quem ativa envelopa para si; quem foi liberado abre a mesma chave; a chave da família cifra itens que os dois leem', async () => {
    const { a, b } = await duas()
    const ck = gerarChaveDaCasa()
    const copia = new Uint8Array(ck)
    // A ativa (envelopa para si mesma) e libera B.
    const paraA = await selarChaveDaCasa(a.sessao, a.perfil, { userId: A, chavePublica: a.perfil.chavePublica }, CASA, ck)
    const paraB = await selarChaveDaCasa(a.sessao, a.perfil, { userId: B, chavePublica: b.perfil.chavePublica }, CASA, ck)
    const abertaA = await abrirChaveDaCasa(a.sessao, a.perfil, { envelope: paraA, dePublica: a.perfil.chavePublica }, CASA, A)
    const abertaB = await abrirChaveDaCasa(b.sessao, b.perfil, { envelope: paraB, dePublica: a.perfil.chavePublica }, CASA, B)
    expect([...abertaA]).toEqual([...copia])
    expect([...abertaB]).toEqual([...copia])

    const sessaoA = await sessaoDaCasa(abertaA)
    const sessaoB = await sessaoDaCasa(abertaB)
    // Os bytes recebidos são zerados depois de virarem CryptoKey.
    expect([...abertaA].every((x) => x === 0)).toBe(true)
    const env = await cifrarItem(sessaoA, { titulo: 'Wi-Fi da casa', senha: 'falsa-123' }, { casaId: CASA, id: CTX.id })
    expect(await abrirItem(sessaoB, env, { casaId: CASA, id: CTX.id })).toEqual({ titulo: 'Wi-Fi da casa', senha: 'falsa-123' })
    // A chave da família NÃO abre um item "Meu" (outra chave) e vice-versa.
    const meu = await cifrarItem(a.sessao, { titulo: 'x' }, { casaId: CASA, id: CTX.id })
    await expect(abrirItem(sessaoB, meu, { casaId: CASA, id: CTX.id })).rejects.toMatchObject({ codigo: 'bloco_invalido' })
  })

  it('um envelope não vale para outra pessoa, outra casa, nem com a chave pública de quem liberou trocada', async () => {
    const { a, b } = await duas()
    const c = await criarCofre('terceira frase falsa para a terceira pessoa', KDF)
    const ck = gerarChaveDaCasa()
    const paraB = await selarChaveDaCasa(a.sessao, a.perfil, { userId: B, chavePublica: b.perfil.chavePublica }, CASA, ck)
    const recebido = { envelope: paraB, dePublica: a.perfil.chavePublica }
    // Outra pessoa (C) com o mesmo envelope: não abre.
    await expect(abrirChaveDaCasa(c.sessao, c.perfil, recebido, CASA, C)).rejects.toBeInstanceOf(ErroCofre)
    // B com o envelope numa casa diferente, ou fingindo ser outro usuário: não abre.
    await expect(abrirChaveDaCasa(b.sessao, b.perfil, recebido, '99999999-9999-4999-8999-999999999999', B)).rejects.toBeInstanceOf(ErroCofre)
    await expect(abrirChaveDaCasa(b.sessao, b.perfil, recebido, CASA, C)).rejects.toBeInstanceOf(ErroCofre)
    // O servidor trocando a chave pública de quem liberou por outra: não abre.
    await expect(abrirChaveDaCasa(b.sessao, b.perfil, { envelope: paraB, dePublica: c.perfil.chavePublica }, CASA, B)).rejects.toBeInstanceOf(ErroCofre)
    // Chave pública malformada.
    await expect(abrirChaveDaCasa(b.sessao, b.perfil, { envelope: paraB, dePublica: 'AAAA' }, CASA, B)).rejects.toBeInstanceOf(ErroCofre)
  })

  it('recusa chave de tamanho errado e gera chaves diferentes a cada vez', async () => {
    const { a } = await duas()
    await expect(selarChaveDaCasa(a.sessao, a.perfil, { userId: A, chavePublica: a.perfil.chavePublica }, CASA, new Uint8Array(16))).rejects.toBeInstanceOf(ErroCofre)
    expect([...gerarChaveDaCasa()]).not.toEqual([...gerarChaveDaCasa()])
  })
})
