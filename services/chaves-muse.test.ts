import { describe, expect, it } from 'vitest'
import { ERRO_CHAVE_LIMITE, ERRO_CHAVE_NOME, gerarChave, hashDaChave } from '@/lib/muse/chave'
import {
  ERRO_MUSE_NAO_ACHEI,
  ERRO_MUSE_SEM_FAMILIA,
  ERRO_MUSE_SEM_PERMISSAO,
  autenticarChave,
  contaPodeUsarMuse,
  criarChave,
  listarChaves,
  revogarChave,
  type ChavesRepo,
  type LinhaDaChave,
  type PapelDaPessoa,
} from './chaves-muse'

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const AGORA = new Date('2026-12-12T12:00:00Z')
const CELIO = uuid(1)
const GISELLE = uuid(2)
const FILHO = uuid(3)
const FAMILIA = uuid(50)
const aleatorio = (n: number) => () => new Uint8Array(32).fill(n)
const pedido = (userId = CELIO, nivel: 'aal1' | 'aal2' | null = 'aal2') => ({ userId, nivel, agora: AGORA })

type Cenario = { papeis?: Record<string, PapelDaPessoa>; casas?: Record<string, string | null>; contas?: Record<string, Record<string, unknown> | null> }

function criarFalso(c: Cenario = {}) {
  const papeis = { [CELIO]: 'adulto', [GISELLE]: 'adulto', [FILHO]: 'filho', ...c.papeis } as Record<string, PapelDaPessoa>
  const casas = { [CELIO]: FAMILIA, [GISELLE]: FAMILIA, [FILHO]: null, ...c.casas } as Record<string, string | null>
  const contas = { [CELIO]: { aceite_versao: 'x' }, ...c.contas } as Record<string, Record<string, unknown> | null>
  let proximo = 100
  const linhas: LinhaDaChave[] = []
  const gravouUso: string[] = []
  const apagou: string[] = []
  const falhas = { porHash: false }
  const repo: ChavesRepo = {
    porHash: async (h) => {
      if (falhas.porHash) throw new Error('banco fora do ar')
      return linhas.find((l) => l.hash === h) ?? null
    },
    porId: async (id) => linhas.find((l) => l.id === id) ?? null,
    deUsuario: async (u) => linhas.filter((l) => l.userId === u),
    criar: async (d) => {
      linhas.push({ id: uuid(proximo++), userId: d.userId, casaId: d.casaId, nome: d.nome, prefixo: d.prefixo, hash: d.hash, escopo: d.escopo, criadaEm: AGORA.toISOString(), expiraEm: d.expiraEm, ultimoUsoEm: null, revogadaEm: null })
    },
    gravarUso: async (id, q) => {
      gravouUso.push(id)
      const l = linhas.find((x) => x.id === id)
      if (l) l.ultimoUsoEm = q
    },
    marcarRevogada: async (id, q) => {
      const l = linhas.find((x) => x.id === id)
      if (l) l.revogadaEm = q
    },
    apagarAntigas: async (u, antes) => {
      apagou.push(antes)
      for (let i = linhas.length - 1; i >= 0; i--) if (linhas[i].userId === u && ((linhas[i].revogadaEm && linhas[i].revogadaEm! < antes) || linhas[i].expiraEm < antes)) linhas.splice(i, 1)
    },
    papel: async (u) => papeis[u] ?? null,
    casaFamiliaDoAdulto: async (u) => casas[u] ?? null,
    metadadosDaConta: async (u) => contas[u] ?? null,
    contarPedido: async () => 1,
  }
  return { repo, linhas, gravouUso, apagou, falhas, contas, papeis }
}

// Conta que abre a tela inicial: aceitou a versão atual dos textos.
import { VERSAO_DOCUMENTOS } from '@/lib/legal/versoes'
const contaOk = { aceite_versao: VERSAO_DOCUMENTOS }
const cenarioOk = (extra: Cenario = {}) => criarFalso({ ...extra, contas: { [CELIO]: contaOk, [GISELLE]: contaOk, ...extra.contas } })

describe('criarChave', () => {
  it('sem escopo, ou com escopo desconhecido, a chave nasce só de leitura', async () => {
    for (const [n, escopo] of [[1, undefined], [2, 'escrita'], [3, 'AGENDA'], [4, null], [5, 1]] as const) {
      const { repo, linhas } = cenarioOk()
      const r = await criarChave(repo, pedido(), { nome: 'Muse', escopo }, { aleatorio: aleatorio(20 + n) })
      expect(r.ok).toBe(true)
      expect(linhas[0].escopo).toBe('leitura')
    }
  })
  it('adulto com segundo fator cria; a chave volta uma vez e o banco só guarda o hash', async () => {
    const { repo, linhas } = cenarioOk()
    const r = await criarChave(repo, pedido(), { nome: 'Muse do Célio' }, { aleatorio: aleatorio(5) })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.chave).toBe(gerarChave(aleatorio(5)()).chave)
    expect(linhas).toHaveLength(1)
    expect(linhas[0].hash).toBe(hashDaChave(r.chave))
    expect(JSON.stringify(linhas)).not.toContain(r.chave)
    expect(linhas[0]).toMatchObject({ userId: CELIO, casaId: FAMILIA, nome: 'Muse do Célio' })
    expect(r.item).toMatchObject({ nome: 'Muse do Célio', estado: 'ativa', ultimoUsoEm: null })
    expect(r.item.expiraEm).toBe('2027-01-11T12:00:00.000Z')
    expect(r.item).not.toHaveProperty('hash')
  })
  it('em teste a validade é de 7 dias', async () => {
    const { repo } = cenarioOk()
    const r = await criarChave(repo, pedido(), { nome: 'Teste' }, { teste: true, aleatorio: aleatorio(5) })
    expect(r.ok && r.item.expiraEm).toBe('2026-12-19T12:00:00.000Z')
  })
  it('sem segundo fator, filho e quem não é da família não criam', async () => {
    const { repo, linhas } = cenarioOk()
    for (const p of [pedido(CELIO, 'aal1'), pedido(CELIO, null), pedido(FILHO), pedido(uuid(99))]) expect(await criarChave(repo, p, { nome: 'x' })).toEqual({ ok: false, erro: ERRO_MUSE_SEM_PERMISSAO })
    expect(linhas).toHaveLength(0)
  })
  it('recusa nome vazio ou grande', async () => {
    const { repo } = cenarioOk()
    for (const nome of ['', '  ', 'x'.repeat(41), undefined]) expect(await criarChave(repo, pedido(), { nome })).toEqual({ ok: false, erro: ERRO_CHAVE_NOME })
  })
  it('adulto sem casa Família não cria', async () => {
    const { repo } = cenarioOk({ casas: { [CELIO]: null } })
    expect(await criarChave(repo, pedido(), { nome: 'x' })).toEqual({ ok: false, erro: ERRO_MUSE_SEM_FAMILIA })
  })
  it('a terceira chave ativa é recusada; revogar libera a vaga', async () => {
    const { repo, linhas } = cenarioOk()
    expect((await criarChave(repo, pedido(), { nome: 'a' }, { aleatorio: aleatorio(1) })).ok).toBe(true)
    expect((await criarChave(repo, pedido(), { nome: 'b' }, { aleatorio: aleatorio(2) })).ok).toBe(true)
    expect(await criarChave(repo, pedido(), { nome: 'c' }, { aleatorio: aleatorio(3) })).toEqual({ ok: false, erro: ERRO_CHAVE_LIMITE })
    expect(await revogarChave(repo, pedido(), linhas[0].id)).toEqual({ ok: true })
    expect((await criarChave(repo, pedido(), { nome: 'c' }, { aleatorio: aleatorio(3) })).ok).toBe(true)
  })
  it('limpa as chaves com mais de 30 dias de revogadas ou expiradas', async () => {
    const { repo, linhas, apagou } = cenarioOk()
    linhas.push({ id: uuid(7), userId: CELIO, casaId: FAMILIA, nome: 'velha', prefixo: 'lev_muse_aaaaaa', hash: 'h', escopo: 'leitura', criadaEm: '2026-09-01T00:00:00Z', expiraEm: '2026-09-30T00:00:00Z', ultimoUsoEm: null, revogadaEm: null })
    await criarChave(repo, pedido(), { nome: 'nova' }, { aleatorio: aleatorio(4) })
    expect(apagou[0]).toBe('2026-11-12T12:00:00.000Z')
    expect(linhas.map((l) => l.nome)).toEqual(['nova'])
  })
})

describe('listarChaves e revogarChave', () => {
  it('lista com estado e sem hash', async () => {
    const { repo } = cenarioOk()
    await criarChave(repo, pedido(), { nome: 'a' }, { aleatorio: aleatorio(1) })
    const r = await listarChaves(repo, pedido())
    expect(r.ok && r.chaves).toHaveLength(1)
    expect(JSON.stringify(r)).not.toContain('hash')
  })
  it('só adulto com 2º fator lista', async () => {
    const { repo } = cenarioOk()
    expect(await listarChaves(repo, pedido(CELIO, 'aal1'))).toEqual({ ok: false, erro: ERRO_MUSE_SEM_PERMISSAO })
    expect(await listarChaves(repo, pedido(FILHO))).toEqual({ ok: false, erro: ERRO_MUSE_SEM_PERMISSAO })
  })
  it('a pessoa não revoga a chave de outra pessoa (nem descobre que existe)', async () => {
    const { repo, linhas } = cenarioOk()
    await criarChave(repo, pedido(), { nome: 'a' }, { aleatorio: aleatorio(1) })
    expect(await revogarChave(repo, pedido(GISELLE), linhas[0].id)).toEqual({ ok: false, erro: ERRO_MUSE_NAO_ACHEI })
    expect(linhas[0].revogadaEm).toBeNull()
  })
  it('id estranho ou inexistente não acha', async () => {
    const { repo } = cenarioOk()
    for (const id of ['x', '', null, uuid(404)]) expect(await revogarChave(repo, pedido(), id)).toEqual({ ok: false, erro: ERRO_MUSE_NAO_ACHEI })
  })
  it('revogar duas vezes não muda a data da primeira', async () => {
    const { repo, linhas } = cenarioOk()
    await criarChave(repo, pedido(), { nome: 'a' }, { aleatorio: aleatorio(1) })
    await revogarChave(repo, pedido(), linhas[0].id)
    const primeira = linhas[0].revogadaEm
    await revogarChave(repo, { ...pedido(), agora: new Date('2026-12-13T00:00:00Z') }, linhas[0].id)
    expect(linhas[0].revogadaEm).toBe(primeira)
  })
})

describe('autenticarChave', () => {
  async function comChave(extra: Cenario = {}) {
    const f = cenarioOk(extra)
    const r = await criarChave(f.repo, pedido(), { nome: 'Muse' }, { aleatorio: aleatorio(9) })
    if (!r.ok) throw new Error('não criou')
    return { ...f, chave: r.chave }
  }
  it('chave certa devolve quem é e a casa, e grava o uso', async () => {
    const { repo, chave, gravouUso } = await comChave()
    expect(await autenticarChave(repo, `Bearer ${chave}`, AGORA)).toEqual({ ok: true, chaveId: expect.any(String), userId: CELIO, casaId: FAMILIA, escopo: 'leitura' })
    expect(gravouUso).toHaveLength(1)
  })
  it('chave criada com escopo agenda volta com escopo agenda na autenticação', async () => {
    const f = cenarioOk()
    const r = await criarChave(f.repo, pedido(), { nome: 'Muse', escopo: 'agenda' }, { aleatorio: aleatorio(11) })
    if (!r.ok) throw new Error('não criou')
    expect(r.item.escopo).toBe('agenda')
    expect(await autenticarChave(f.repo, `Bearer ${r.chave}`, AGORA)).toMatchObject({ ok: true, escopo: 'agenda' })
  })
  it('não regrava o uso antes de 10 minutos', async () => {
    const { repo, chave, gravouUso } = await comChave()
    await autenticarChave(repo, `Bearer ${chave}`, AGORA)
    await autenticarChave(repo, `Bearer ${chave}`, new Date(AGORA.getTime() + 5 * 60 * 1000))
    expect(gravouUso).toHaveLength(1)
  })
  it('sem cabeçalho = sem-chave; formato errado ou chave desconhecida = chave-invalida', async () => {
    const { repo } = await comChave()
    for (const c of [null, undefined, '', '   ']) expect(await autenticarChave(repo, c, AGORA)).toEqual({ ok: false, erro: 'sem-chave' })
    for (const c of ['Bearer abc', 'Basic x', `Bearer ${gerarChave(aleatorio(77)()).chave}`]) expect(await autenticarChave(repo, c, AGORA)).toEqual({ ok: false, erro: 'chave-invalida' })
  })
  it('revogada e expirada recusam', async () => {
    const { repo, chave, linhas } = await comChave()
    expect(await autenticarChave(repo, `Bearer ${chave}`, new Date('2027-02-01T00:00:00Z'))).toEqual({ ok: false, erro: 'chave-invalida' })
    await revogarChave(repo, pedido(), linhas[0].id)
    expect(await autenticarChave(repo, `Bearer ${chave}`, AGORA)).toEqual({ ok: false, erro: 'chave-invalida' })
  })
  it('quem deixou de ser adulto ou saiu da casa da chave não usa mais', async () => {
    const a = await comChave()
    ;(a.linhas[0] as { casaId: string }).casaId = uuid(51)
    expect(await autenticarChave(a.repo, `Bearer ${a.chave}`, AGORA)).toEqual({ ok: false, erro: 'chave-invalida' })
    const b = await comChave()
    b.papeis[CELIO] = 'filho'
    expect(await autenticarChave(b.repo, `Bearer ${b.chave}`, AGORA)).toEqual({ ok: false, erro: 'chave-invalida' })
  })
  it('conta bloqueada (exclusão agendada, termos novos, senha provisória, tablet, conta apagada) recusa', async () => {
    for (const bloqueio of [{ exclusao_agendada_em: '2026-12-01T00:00:00Z' }, { aceite_versao: 'antiga' }, { trocar_senha: true }, null]) {
      const f = await comChave()
      f.contas[CELIO] = bloqueio === null ? null : { ...contaOk, ...bloqueio }
      expect(await autenticarChave(f.repo, `Bearer ${f.chave}`, AGORA)).toEqual({ ok: false, erro: 'chave-invalida' })
    }
  })
  it('falha do banco vira falha-interna, sem dado', async () => {
    const { repo, chave, falhas } = await comChave()
    falhas.porHash = true
    expect(await autenticarChave(repo, `Bearer ${chave}`, AGORA)).toEqual({ ok: false, erro: 'falha-interna' })
  })
})

describe('contaPodeUsarMuse', () => {
  it('só conta em dia abre', () => {
    expect(contaPodeUsarMuse(contaOk)).toBe(true)
    expect(contaPodeUsarMuse({})).toBe(false)
    expect(contaPodeUsarMuse(null)).toBe(false)
    expect(contaPodeUsarMuse({ ...contaOk, exclusao_agendada_em: '2026-12-01T00:00:00Z' })).toBe(false)
  })
})
