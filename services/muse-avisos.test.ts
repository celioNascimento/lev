import { describe, expect, it, vi } from 'vitest'
import type { AvisoGravado, CompromissoDoAviso, NovoAviso } from '@/lib/muse/avisos-adultos'
import type { Membro } from '@/lib/quadro/agenda'
import { criarAvisosDoQuadro, lerAvisosDoMuse, limparAvisosAntigos, marcarAvisoEntregue, minimoDoCompromisso, type AvisosRepo } from './muse-avisos'

const AGORA = new Date('2026-12-16T15:00:00Z')
const CID = '11111111-1111-4111-8111-111111111111'
const AID = '22222222-2222-4222-8222-222222222222'
const MEMBROS: Membro[] = [
  { userId: 'celio', nome: 'Célio', papel: 'adulto' },
  { userId: 'gih', nome: 'Giselle', papel: 'adulto' },
  { userId: 'leo', nome: 'Léo', papel: 'filho' },
]
const MINIMO = { titulo: 'Dentista', dia: '2027-01-11', horaInicio: '09:00' }
const DIA = 24 * 60 * 60 * 1000

const aviso = (o: Partial<AvisoGravado> = {}): AvisoGravado => ({
  id: AID, userId: 'gih', compromissoId: CID, tipo: 'criado', versao: 1, criadoEm: new Date(AGORA.getTime() - 3600_000), expiraEm: new Date(AGORA.getTime() + 6 * DIA), entregueEm: null, titulo: null, dia: null, horaInicio: null, ...o,
})

// Banco em memória: guarda só o que os testes precisam.
function repoEmMemoria(inicial: AvisoGravado[] = [], compromissos: Record<string, CompromissoDoAviso> = {}) {
  const linhas = [...inicial]
  let seq = 0
  const r: AvisosRepo & { linhas: AvisoGravado[] } = {
    linhas,
    doCompromisso: async (id) => linhas.filter((a) => a.compromissoId === id),
    gravar: vi.fn(async (_casa: string, novos: readonly NovoAviso[], agora: Date) => {
      const ids: string[] = []
      for (const n of novos) {
        if (linhas.some((a) => a.userId === n.userId && a.compromissoId === n.compromissoId && a.versao === n.versao)) continue
        const id = `novo-${++seq}`
        linhas.push({ id, userId: n.userId, compromissoId: n.compromissoId, tipo: n.tipo, versao: n.versao, criadoEm: agora, expiraEm: n.expiraEm, entregueEm: null, titulo: n.minimo?.titulo ?? null, dia: n.minimo?.dia ?? null, horaInicio: n.minimo?.horaInicio ?? null })
        ids.push(id)
      }
      return ids
    }),
    apagar: vi.fn(async (ids: readonly string[]) => {
      for (const id of ids) {
        const i = linhas.findIndex((a) => a.id === id)
        if (i >= 0) linhas.splice(i, 1)
      }
    }),
    pendentesDe: async (userId) => linhas.filter((a) => a.userId === userId && !a.entregueEm && a.expiraEm > AGORA),
    compromissos: async (_c, ids) => new Map(ids.flatMap((i) => (compromissos[i] ? [[i, compromissos[i]] as const] : []))),
    membros: async () => MEMBROS,
    marcarEntregue: async (userId, _c, id, agora) => {
      const a = linhas.find((x) => x.id === id && x.userId === userId)
      if (!a) return 'nao-achado'
      if (a.entregueEm) return 'ja'
      a.entregueEm = agora
      return 'marcado'
    },
    paraLimpar: async () => [...linhas],
  }
  return r
}

describe('criarAvisosDoQuadro', () => {
  it('criação: grava um "criado" para cada destinatário', async () => {
    const r = repoEmMemoria()
    await criarAvisosDoQuadro(r, () => AGORA).criado({ casaId: 'casa', compromissoId: CID, destinatarios: ['gih'] })
    expect(r.linhas).toHaveLength(1)
    expect(r.linhas[0]).toMatchObject({ userId: 'gih', tipo: 'criado', versao: 1, titulo: null })
  })
  it('criação sem destinatário não grava nada', async () => {
    const r = repoEmMemoria()
    await criarAvisosDoQuadro(r, () => AGORA).criado({ casaId: 'casa', compromissoId: CID, destinatarios: [] })
    expect(r.gravar).not.toHaveBeenCalled()
  })
  it('falha ao gravar nunca derruba a criação (só registra a mensagem)', async () => {
    const r = repoEmMemoria()
    r.gravar = vi.fn(async () => { throw new Error('banco fora do ar') })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(criarAvisosDoQuadro(r, () => AGORA).criado({ casaId: 'casa', compromissoId: CID, destinatarios: ['gih'] })).resolves.toBeUndefined()
    expect(log).toHaveBeenCalledWith(expect.stringContaining('aviso de criação'), 'banco fora do ar')
    log.mockRestore()
  })
  it('edição que muda a hora: "alterado" versão 2 depois de entregue o primeiro', async () => {
    const r = repoEmMemoria([aviso({ entregueEm: AGORA })])
    await criarAvisosDoQuadro(r, () => AGORA).editado({ casaId: 'casa', compromissoId: CID, antes: ['gih'], depois: ['gih'], mudou: true, minimo: MINIMO })
    expect(r.linhas.map((a) => [a.tipo, a.versao])).toEqual([['criado', 1], ['alterado', 2]])
  })
  it('edição com aviso ainda pendente não duplica', async () => {
    const r = repoEmMemoria([aviso()])
    await criarAvisosDoQuadro(r, () => AGORA).editado({ casaId: 'casa', compromissoId: CID, antes: ['gih'], depois: ['gih'], mudou: true, minimo: MINIMO })
    expect(r.linhas).toHaveLength(1)
  })
  it('edição que só muda o título não avisa', async () => {
    const r = repoEmMemoria([aviso({ entregueEm: AGORA })])
    await criarAvisosDoQuadro(r, () => AGORA).editado({ casaId: 'casa', compromissoId: CID, antes: ['gih'], depois: ['gih'], mudou: false, minimo: MINIMO })
    expect(r.linhas).toHaveLength(1)
  })
  it('cancelamento: grava o "cancelado" com o mínimo só para quem já soube e, ao confirmar, apaga o que esperava', async () => {
    const r = repoEmMemoria([aviso({ id: 'a1', entregueEm: AGORA }), aviso({ id: 'a2', userId: 'celio', versao: 1 })])
    const c = await criarAvisosDoQuadro(r, () => AGORA).cancelando({ casaId: 'casa', compromissoId: CID, minimo: MINIMO })
    const cancelados = r.linhas.filter((a) => a.tipo === 'cancelado')
    expect(cancelados).toHaveLength(1)
    expect(cancelados[0]).toMatchObject({ userId: 'gih', titulo: 'Dentista', dia: '2027-01-11', horaInicio: '09:00' })
    await c.confirmar()
    // o pendente de quem nunca soube foi apagado; quem não soube não recebe cancelamento
    expect(r.linhas.find((a) => a.id === 'a2')).toBeUndefined()
    expect(r.linhas.filter((a) => a.userId === 'celio')).toHaveLength(0)
  })
  it('se a exclusão falhar, "desfazer" retira o cancelado e o que esperava continua', async () => {
    const r = repoEmMemoria([aviso({ id: 'a1', entregueEm: AGORA }), aviso({ id: 'a2', userId: 'celio' })])
    const c = await criarAvisosDoQuadro(r, () => AGORA).cancelando({ casaId: 'casa', compromissoId: CID, minimo: MINIMO })
    await c.desfazer()
    expect(r.linhas.map((a) => a.id).sort()).toEqual(['a1', 'a2'])
  })
  it('falha ao planejar o cancelamento nunca derruba: devolve um cancelamento que não faz nada', async () => {
    const r = repoEmMemoria()
    r.doCompromisso = async () => { throw new Error('sem banco') }
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const c = await criarAvisosDoQuadro(r, () => AGORA).cancelando({ casaId: 'casa', compromissoId: CID, minimo: MINIMO })
    await expect(c.confirmar()).resolves.toBeUndefined()
    await expect(c.desfazer()).resolves.toBeUndefined()
    log.mockRestore()
  })
})

describe('minimoDoCompromisso', () => {
  it('corta o título em 80 letras e nunca leva o local', () => {
    const m = minimoDoCompromisso({ titulo: 'x'.repeat(100), dia: '2027-01-11', horaInicio: null, local: 'Clínica' } as never)
    expect(m.titulo).toHaveLength(80)
    expect(Object.keys(m).sort()).toEqual(['dia', 'horaInicio', 'titulo'])
  })
})

describe('lerAvisosDoMuse', () => {
  const comp: CompromissoDoAviso = { titulo: 'Dentista', dia: '2027-01-11', horaInicio: '09:00', horaFim: '10:00', local: 'Clínica Sorriso', criadoPor: 'celio' }
  it('devolve só os pendentes da dona da chave, pela lista branca, sem ids de login nem de compromisso', async () => {
    const r = repoEmMemoria([aviso(), aviso({ id: 'outro', userId: 'celio' })], { [CID]: comp })
    const lista = await lerAvisosDoMuse(r, { userId: 'gih', casaId: 'casa' }, AGORA)
    expect(lista).toEqual([{ id: AID, tipo: 'criado', versao: 1, titulo: 'Dentista', dia: '2027-01-11', horaInicio: '09:00', horaFim: '10:00', local: 'Clínica Sorriso', criadoPor: 'Célio' }])
    const texto = JSON.stringify(lista)
    for (const proibido of ['gih', 'celio', CID, 'casa']) expect(texto).not.toContain(proibido)
  })
  it('o cancelado sai só com o mínimo: sem local e sem quem criou', async () => {
    const r = repoEmMemoria([aviso({ tipo: 'cancelado', compromissoId: null, titulo: 'Dentista', dia: '2027-01-11', horaInicio: '09:00' })])
    expect(await lerAvisosDoMuse(r, { userId: 'gih', casaId: 'casa' }, AGORA)).toEqual([{ id: AID, tipo: 'cancelado', versao: 1, titulo: 'Dentista', dia: '2027-01-11', horaInicio: '09:00', horaFim: null, local: null, criadoPor: null }])
  })
  it('aviso cujo compromisso não existe mais não sai (falha fechada)', async () => {
    const r = repoEmMemoria([aviso()], {})
    expect(await lerAvisosDoMuse(r, { userId: 'gih', casaId: 'casa' }, AGORA)).toEqual([])
  })
  it('sem avisos, nem consulta compromissos', async () => {
    const r = repoEmMemoria()
    r.compromissos = vi.fn(async () => new Map())
    expect(await lerAvisosDoMuse(r, { userId: 'gih', casaId: 'casa' }, AGORA)).toEqual([])
    expect(r.compromissos).not.toHaveBeenCalled()
  })
  it('expirado e entregue não saem; no máximo 20', async () => {
    const muitos = Array.from({ length: 25 }, (_, i) => aviso({ id: `a${i}`, versao: i + 1, criadoEm: new Date(AGORA.getTime() - (100 - i) * 1000) }))
    const r = repoEmMemoria([...muitos, aviso({ id: 'velho', versao: 99, expiraEm: new Date(AGORA.getTime() - 1) }), aviso({ id: 'ok', versao: 98, entregueEm: AGORA })], { [CID]: comp })
    const lista = await lerAvisosDoMuse(r, { userId: 'gih', casaId: 'casa' }, AGORA)
    expect(lista).toHaveLength(20)
    expect(lista.map((a) => a.id)).not.toContain('velho')
    expect(lista.map((a) => a.id)).not.toContain('ok')
  })
})

describe('marcarAvisoEntregue', () => {
  it('marca, e repetir também dá certo', async () => {
    const r = repoEmMemoria([aviso()])
    expect(await marcarAvisoEntregue(r, { userId: 'gih', casaId: 'casa' }, AID, AGORA)).toEqual({ ok: true })
    expect(r.linhas[0].entregueEm).toEqual(AGORA)
    expect(await marcarAvisoEntregue(r, { userId: 'gih', casaId: 'casa' }, AID, AGORA)).toEqual({ ok: true })
  })
  it('aviso de outra pessoa, inexistente e id malformado dão o mesmo 404', async () => {
    const r = repoEmMemoria([aviso()])
    const ctx = { userId: 'celio', casaId: 'casa' }
    const a = await marcarAvisoEntregue(r, ctx, AID, AGORA)
    const b = await marcarAvisoEntregue(r, ctx, '33333333-3333-4333-8333-333333333333', AGORA)
    const c = await marcarAvisoEntregue(r, ctx, 'nao-e-uuid', AGORA)
    expect([a, b, c]).toEqual([{ ok: false, status: 404 }, { ok: false, status: 404 }, { ok: false, status: 404 }])
    expect(r.linhas[0].entregueEm).toBeNull()
  })
})

describe('limparAvisosAntigos', () => {
  it('apaga só entregue ou expirado há mais de 7 dias', async () => {
    const r = repoEmMemoria([
      aviso({ id: 'velho-entregue', entregueEm: new Date(AGORA.getTime() - 8 * DIA), versao: 1 }),
      aviso({ id: 'velho-expirado', expiraEm: new Date(AGORA.getTime() - 8 * DIA), versao: 2 }),
      aviso({ id: 'recente', entregueEm: new Date(AGORA.getTime() - 2 * DIA), versao: 3 }),
      aviso({ id: 'pendente', versao: 4 }),
    ])
    expect(await limparAvisosAntigos(r, AGORA)).toBe(2)
    expect(r.linhas.map((a) => a.id).sort()).toEqual(['pendente', 'recente'])
  })
  it('erro na limpeza não estoura', async () => {
    const r = repoEmMemoria()
    r.paraLimpar = async () => { throw new Error('x') }
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await limparAvisosAntigos(r, AGORA)).toBe(0)
    log.mockRestore()
  })
})
