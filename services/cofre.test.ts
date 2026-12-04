import { describe, expect, it, vi } from 'vitest'
import type { PerfilCofre } from '@/lib/cofre/formato'
import { ativarCofreDaFamilia, criarMeuCofre, dispensarAvisoDeSaida, esvaziarMinhaLixeira, excluirItemParaSempre, liberarMembroDoCofre, mandarItemParaLixeira, restaurarItemDaLixeira, salvarItemCofre, trocarEnvelopesDoCofre, type CofreRepo } from './cofre'

const ID = '22222222-2222-4222-8222-222222222222'
const CASA = '11111111-1111-4111-8111-111111111111'
// Blocos FALSOS (só o formato importa; o servidor não decifra nada).
const selado = 'AAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBB'
const PERFIL: PerfilCofre = { formato: 1, kdf: { alg: 'argon2id', m: 65536, t: 3, p: 1 }, salt: 'AAAAAAAAAAAAAAAAAAAAAA==', vkMestra: selado, vkRecuperacao: selado, chavePublica: 'CCCCCCCCCCCCCCCCCCCCCCCC', chavePrivadaEnv: selado }

function repoFalso(sobre: Partial<CofreRepo> = {}): CofreRepo {
  return {
    casas: vi.fn(async () => [{ id: CASA, tipo: 'pessoal' as const }]),
    casaPessoalId: vi.fn(async () => CASA),
    lerPerfil: vi.fn(async () => null),
    listarItens: vi.fn(async () => []),
    criarPerfil: vi.fn(async () => true),
    trocarEnvelopes: vi.fn(async () => true),
    criarItem: vi.fn(async () => true),
    atualizarItem: vi.fn(async () => true),
    definirApagado: vi.fn(async () => true),
    excluirItem: vi.fn(async () => true),
    esvaziarLixeira: vi.fn(async () => 0),
    lerChaveDaCasa: vi.fn(async () => null),
    listarMembros: vi.fn(async () => []),
    listarAvisos: vi.fn(async () => []),
    existeChaveNaCasa: vi.fn(async () => false),
    criarChaveDaCasa: vi.fn(async () => true),
    liberarMembro: vi.fn(async () => true),
    dispensarAviso: vi.fn(async () => true),
    ...sobre,
  }
}

describe('criarMeuCofre', () => {
  it('grava um perfil válido', async () => {
    const r = repoFalso()
    expect(await criarMeuCofre(r, PERFIL)).toEqual({ ok: true })
    expect(r.criarPerfil).toHaveBeenCalledWith(PERFIL)
  })

  it('recusa formato errado, parâmetros fracos do Argon2id e bloco malformado, sem gravar', async () => {
    const r = repoFalso()
    for (const ruim of [
      { ...PERFIL, formato: 2 },
      { ...PERFIL, kdf: { alg: 'argon2id', m: 1024, t: 1, p: 1 } },
      { ...PERFIL, kdf: { alg: 'pbkdf2', m: 65536, t: 3, p: 1 } },
      { ...PERFIL, vkMestra: 'sem-ponto' },
      { ...PERFIL, salt: 'curto' },
      { ...PERFIL, chavePublica: 'tem espaço e <html>' },
      null,
      'texto',
    ]) {
      expect(await criarMeuCofre(r, ruim)).toMatchObject({ ok: false })
    }
    expect(r.criarPerfil).not.toHaveBeenCalled()
  })

  it('só grava os campos conhecidos (ignora o que sobrar no pedido)', async () => {
    const r = repoFalso()
    await criarMeuCofre(r, { ...PERFIL, senhaAberta: 'nunca-deveria-chegar' })
    expect(JSON.stringify((r.criarPerfil as ReturnType<typeof vi.fn>).mock.calls[0][0])).not.toContain('nunca-deveria-chegar')
  })

  it('sem casa pessoal (ou sem 2º fator) recusa; cofre repetido avisa', async () => {
    expect(await criarMeuCofre(repoFalso({ casaPessoalId: async () => null }), PERFIL)).toMatchObject({ ok: false })
    expect(await criarMeuCofre(repoFalso({ criarPerfil: async () => false }), PERFIL)).toMatchObject({ ok: false, erro: expect.stringContaining('já tem um cofre') })
  })

  it('falha do banco vira mensagem amigável e não vaza detalhes', async () => {
    const espiao = vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await criarMeuCofre(repoFalso({ criarPerfil: async () => { throw new Error('boom interno') } }), PERFIL)
    expect(r).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
    espiao.mockRestore()
  })
})

describe('trocarEnvelopesDoCofre', () => {
  const esperado = { vkMestra: selado, vkRecuperacao: selado }

  it('troca a mestra (kdf + salt + vkMestra juntos)', async () => {
    const r = repoFalso()
    const novo = { kdf: PERFIL.kdf, salt: PERFIL.salt, vkMestra: 'DDDDDDDDDDDDDDDD.EEEEEEEEEEEEEEEEEEEE' }
    expect(await trocarEnvelopesDoCofre(r, { esperado, novo })).toEqual({ ok: true })
    expect(r.trocarEnvelopes).toHaveBeenCalledWith(esperado, novo)
  })

  it('troca só a chave de recuperação', async () => {
    const r = repoFalso()
    expect(await trocarEnvelopesDoCofre(r, { esperado, novo: { vkRecuperacao: 'DDDDDDDDDDDDDDDD.EEEEEEEEEEEEEEEEEEEE' } })).toEqual({ ok: true })
  })

  it('recusa troca de mestra incompleta, vazia ou com kdf fraco', async () => {
    const r = repoFalso()
    expect(await trocarEnvelopesDoCofre(r, { esperado, novo: { vkMestra: selado } })).toMatchObject({ ok: false })
    expect(await trocarEnvelopesDoCofre(r, { esperado, novo: {} })).toMatchObject({ ok: false })
    expect(await trocarEnvelopesDoCofre(r, { esperado, novo: { kdf: { alg: 'argon2id', m: 1024, t: 1, p: 1 }, salt: PERFIL.salt, vkMestra: selado } })).toMatchObject({ ok: false })
    expect(await trocarEnvelopesDoCofre(r, { novo: {} })).toMatchObject({ ok: false })
    expect(r.trocarEnvelopes).not.toHaveBeenCalled()
  })

  it('tela velha (envelopes já trocados em outro aparelho) é recusada', async () => {
    const r = repoFalso({ trocarEnvelopes: async () => false })
    expect(await trocarEnvelopesDoCofre(r, { esperado, novo: { vkRecuperacao: selado } })).toMatchObject({ ok: false, erro: expect.stringContaining('outro aparelho') })
  })
})

describe('itens', () => {
  const dados = { id: ID, iv: 'AAAAAAAAAAAAAAAA', blob: 'QUJDREVGR0hJSktMTU5PUA==' }

  it('item novo (sem versão) cria na casa pessoal; com versão atualiza', async () => {
    const r = repoFalso()
    expect(await salvarItemCofre(r, dados)).toEqual({ ok: true })
    expect(r.criarItem).toHaveBeenCalledWith({ ...dados, casaId: CASA })
    expect(await salvarItemCofre(r, { ...dados, versao: 3 })).toEqual({ ok: true })
    expect(r.atualizarItem).toHaveBeenCalledWith(CASA, ID, 3, { iv: dados.iv, blob: dados.blob })
  })

  it('conflito de versão devolve aviso', async () => {
    const r = repoFalso({ atualizarItem: async () => false })
    expect(await salvarItemCofre(r, { ...dados, versao: 1 })).toMatchObject({ ok: false, erro: expect.stringContaining('mudou em outro aparelho') })
  })

  it('recusa id, iv, bloco ou versão malformados', async () => {
    const r = repoFalso()
    expect(await salvarItemCofre(r, { ...dados, id: 'abc' })).toMatchObject({ ok: false })
    expect(await salvarItemCofre(r, { ...dados, iv: '<script>' })).toMatchObject({ ok: false })
    expect(await salvarItemCofre(r, { ...dados, blob: '' })).toMatchObject({ ok: false })
    expect(await salvarItemCofre(r, { ...dados, versao: 0 })).toMatchObject({ ok: false })
    expect(await salvarItemCofre(r, { ...dados, versao: 'x' })).toMatchObject({ ok: false })
    expect(r.criarItem).not.toHaveBeenCalled()
    expect(r.atualizarItem).not.toHaveBeenCalled()
  })

  it('sem casa pessoal nada é gravado', async () => {
    const r = repoFalso({ casaPessoalId: async () => null })
    expect(await salvarItemCofre(r, dados)).toMatchObject({ ok: false })
    expect(await mandarItemParaLixeira(r, { id: ID })).toMatchObject({ ok: false })
    expect(await esvaziarMinhaLixeira(r)).toMatchObject({ ok: false })
    expect(r.criarItem).not.toHaveBeenCalled()
  })

  it('lixeira: mandar, restaurar, excluir de vez e esvaziar', async () => {
    const r = repoFalso()
    const agora = new Date('2026-12-04T12:00:00Z')
    expect(await mandarItemParaLixeira(r, { id: ID }, agora)).toEqual({ ok: true })
    expect(r.definirApagado).toHaveBeenCalledWith(CASA, ID, '2026-12-04T12:00:00.000Z')
    expect(await restaurarItemDaLixeira(r, { id: ID })).toEqual({ ok: true })
    expect(r.definirApagado).toHaveBeenLastCalledWith(CASA, ID, null)
    expect(await excluirItemParaSempre(r, { id: ID })).toEqual({ ok: true })
    expect(await esvaziarMinhaLixeira(r)).toEqual({ ok: true })
    expect(r.esvaziarLixeira).toHaveBeenCalledWith(CASA)
  })

  it('excluir um item que não está na lixeira avisa; id inválido é recusado', async () => {
    const r = repoFalso({ excluirItem: async () => false })
    expect(await excluirItemParaSempre(r, { id: ID })).toMatchObject({ ok: false, erro: expect.stringContaining('não está na lixeira') })
    expect(await excluirItemParaSempre(r, { id: 'nao-e-uuid' })).toMatchObject({ ok: false })
  })
})

const FAM = '44444444-4444-4444-8444-444444444444'
const EU = '55555555-5555-4555-8555-555555555555'
const ELA = '66666666-6666-4666-8666-666666666666'
const PUB_ELA = 'DDDDDDDDDDDDDDDDDDDDDDDD'
const ENVELOPE = 'AAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBB'
const CHAVE: { envelope: string; dePublica: string } = { envelope: ENVELOPE, dePublica: PERFIL.chavePublica }
const CASAS = [{ id: CASA, tipo: 'pessoal' as const }, { id: FAM, tipo: 'familia' as const }]
const MEMBROS = [
  { userId: EU, nome: 'Célio', chavePublica: PERFIL.chavePublica, liberado: true, souEu: true },
  { userId: ELA, nome: 'Giselle', chavePublica: PUB_ELA, liberado: false, souEu: false },
]

describe('itens na Família', () => {
  const dados = { id: ID, iv: 'AAAAAAAAAAAAAAAA', blob: 'QUJDREVGR0hJSktMTU5PUA==' }

  it('grava na casa da família só para quem já tem a chave; sem a chave, recusa e não grava', async () => {
    const comChave = repoFalso({ casas: async () => CASAS, lerChaveDaCasa: async () => CHAVE })
    expect(await salvarItemCofre(comChave, { ...dados, casaId: FAM })).toEqual({ ok: true })
    expect(comChave.criarItem).toHaveBeenCalledWith({ ...dados, casaId: FAM })

    const semChave = repoFalso({ casas: async () => CASAS, lerChaveDaCasa: async () => null })
    expect(await salvarItemCofre(semChave, { ...dados, casaId: FAM })).toMatchObject({ ok: false, erro: expect.stringContaining('não foi liberado') })
    expect(semChave.criarItem).not.toHaveBeenCalled()
    expect(await mandarItemParaLixeira(semChave, { id: ID, casaId: FAM })).toMatchObject({ ok: false })
    expect(await esvaziarMinhaLixeira(semChave, FAM)).toMatchObject({ ok: false })
  })

  it('recusa casa que não é da pessoa (o cliente de serviço ignora o RLS, por isso o serviço confere)', async () => {
    const r = repoFalso({ casas: async () => CASAS })
    const alheia = '77777777-7777-4777-8777-777777777777'
    expect(await salvarItemCofre(r, { ...dados, casaId: alheia })).toMatchObject({ ok: false, erro: expect.stringContaining('espaço') })
    expect(await salvarItemCofre(r, { ...dados, casaId: 'nao-e-uuid' })).toMatchObject({ ok: false })
    expect(await restaurarItemDaLixeira(r, { id: ID, casaId: alheia })).toMatchObject({ ok: false })
    expect(r.criarItem).not.toHaveBeenCalled()
    expect(r.definirApagado).not.toHaveBeenCalled()
  })

  it('lixeira da família: mandar, restaurar, excluir e esvaziar usam a casa da família', async () => {
    const r = repoFalso({ casas: async () => CASAS, lerChaveDaCasa: async () => CHAVE })
    expect(await mandarItemParaLixeira(r, { id: ID, casaId: FAM }, new Date('2026-12-04T12:00:00Z'))).toEqual({ ok: true })
    expect(r.definirApagado).toHaveBeenCalledWith(FAM, ID, '2026-12-04T12:00:00.000Z')
    expect(await excluirItemParaSempre(r, { id: ID, casaId: FAM })).toEqual({ ok: true })
    expect(r.excluirItem).toHaveBeenCalledWith(FAM, ID)
    expect(await esvaziarMinhaLixeira(r, FAM)).toEqual({ ok: true })
    expect(r.esvaziarLixeira).toHaveBeenCalledWith(FAM)
  })
})

describe('ativarCofreDaFamilia', () => {
  it('cria a chave da família com a chave PÚBLICA do perfil gravado (nunca a do pedido)', async () => {
    const r = repoFalso({ casas: async () => CASAS, lerPerfil: async () => PERFIL })
    expect(await ativarCofreDaFamilia(r, { casaId: FAM, envelope: ENVELOPE })).toEqual({ ok: true })
    expect(r.criarChaveDaCasa).toHaveBeenCalledWith({ casaId: FAM, envelope: ENVELOPE, dePublica: PERFIL.chavePublica })
  })

  it('recusa: sem cofre, casa pessoal, envelope malformado, ou Família já ativada (sem gravar)', async () => {
    const base = { casas: async () => CASAS, lerPerfil: async () => PERFIL }
    const semCofre = repoFalso({ ...base, lerPerfil: async () => null })
    expect(await ativarCofreDaFamilia(semCofre, { casaId: FAM, envelope: ENVELOPE })).toMatchObject({ ok: false })
    const r = repoFalso(base)
    expect(await ativarCofreDaFamilia(r, { casaId: CASA, envelope: ENVELOPE })).toMatchObject({ ok: false })
    expect(await ativarCofreDaFamilia(r, { casaId: FAM, envelope: 'sem-ponto' })).toMatchObject({ ok: false })
    const jaAtiva = repoFalso({ ...base, existeChaveNaCasa: async () => true })
    expect(await ativarCofreDaFamilia(jaAtiva, { casaId: FAM, envelope: ENVELOPE })).toMatchObject({ ok: false, erro: expect.stringContaining('já foi ativada') })
    // Corrida: duas pessoas ativando ao mesmo tempo; o banco recusa a segunda.
    const corrida = repoFalso({ ...base, criarChaveDaCasa: async () => false })
    expect(await ativarCofreDaFamilia(corrida, { casaId: FAM, envelope: ENVELOPE })).toMatchObject({ ok: false, erro: expect.stringContaining('já foi ativada') })
    expect(r.criarChaveDaCasa).not.toHaveBeenCalled()
  })
})

describe('liberarMembroDoCofre', () => {
  const pedido = { casaId: FAM, destinoId: ELA, destinoChavePublica: PUB_ELA, envelope: ENVELOPE }
  const base = { casas: async () => CASAS, lerChaveDaCasa: async () => CHAVE, lerPerfil: async () => PERFIL, listarMembros: async () => MEMBROS }

  it('libera quem é da casa, tem cofre e ainda não foi liberado; a chave pública de quem libera vem do perfil', async () => {
    const r = repoFalso(base)
    expect(await liberarMembroDoCofre(r, pedido)).toEqual({ ok: true })
    expect(r.liberarMembro).toHaveBeenCalledWith({ casaId: FAM, destinoId: ELA, envelope: ENVELOPE, dePublica: PERFIL.chavePublica })
  })

  it('só quem já tem a chave libera', async () => {
    const r = repoFalso({ ...base, lerChaveDaCasa: async () => null })
    expect(await liberarMembroDoCofre(r, pedido)).toMatchObject({ ok: false, erro: expect.stringContaining('já tem a chave') })
    expect(r.liberarMembro).not.toHaveBeenCalled()
  })

  it('recusa quem não é da casa, a própria pessoa, quem já foi liberado, quem não tem cofre', async () => {
    const dela = (sobre: object) => repoFalso({ ...base, listarMembros: async () => [MEMBROS[0], { ...MEMBROS[1], ...sobre }] })
    for (const r of [
      repoFalso({ ...base, listarMembros: async () => [MEMBROS[0]] }),
      dela({ liberado: true }),
      dela({ chavePublica: null }),
    ]) {
      expect(await liberarMembroDoCofre(r, pedido)).toMatchObject({ ok: false })
      expect(r.liberarMembro).not.toHaveBeenCalled()
    }
    const eu = repoFalso(base)
    expect(await liberarMembroDoCofre(eu, { ...pedido, destinoId: EU, destinoChavePublica: PERFIL.chavePublica })).toMatchObject({ ok: false })
    expect(eu.liberarMembro).not.toHaveBeenCalled()
  })

  it('se a chave pública da pessoa mudou desde que o aparelho gerou o código, recusa (o código já não vale)', async () => {
    const r = repoFalso(base)
    expect(await liberarMembroDoCofre(r, { ...pedido, destinoChavePublica: 'EEEEEEEEEEEEEEEEEEEEEEEE' })).toMatchObject({ ok: false, erro: expect.stringContaining('mudou') })
    expect(r.liberarMembro).not.toHaveBeenCalled()
  })

  it('pedido malformado, casa pessoal, função ausente no banco e liberação repetida', async () => {
    const r = repoFalso(base)
    expect(await liberarMembroDoCofre(r, { ...pedido, destinoId: 'x' })).toMatchObject({ ok: false })
    expect(await liberarMembroDoCofre(r, { ...pedido, envelope: 'sem-ponto' })).toMatchObject({ ok: false })
    expect(await liberarMembroDoCofre(r, { ...pedido, casaId: CASA })).toMatchObject({ ok: false })
    expect(await liberarMembroDoCofre(repoFalso({ ...base, listarMembros: async () => undefined }), pedido)).toMatchObject({ ok: false })
    expect(await liberarMembroDoCofre(repoFalso({ ...base, liberarMembro: async () => false }), pedido)).toMatchObject({ ok: false, erro: expect.stringContaining('já foi liberada') })
    expect(r.liberarMembro).not.toHaveBeenCalled()
  })

  it('falha do banco vira mensagem amigável', async () => {
    const espiao = vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = repoFalso({ ...base, liberarMembro: async () => { throw new Error('LEV: boom') } })
    expect(await liberarMembroDoCofre(r, pedido)).toEqual({ ok: false, erro: 'Não foi possível salvar agora. Tente de novo em instantes.' })
    espiao.mockRestore()
  })
})

describe('dispensarAvisoDeSaida', () => {
  it('dispensa um aviso; id inválido ou aviso que não existe avisa', async () => {
    const r = repoFalso()
    expect(await dispensarAvisoDeSaida(r, ID)).toEqual({ ok: true })
    expect(r.dispensarAviso).toHaveBeenCalledWith(ID)
    expect(await dispensarAvisoDeSaida(r, 'x')).toMatchObject({ ok: false })
    expect(await dispensarAvisoDeSaida(repoFalso({ dispensarAviso: async () => false }), ID)).toMatchObject({ ok: false })
  })
})
