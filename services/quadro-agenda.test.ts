import { describe, expect, it, vi } from 'vitest'
import type { Membro } from '@/lib/quadro/agenda'
import { apagarCompromisso, criarCompromisso, responderConvite, type AgendaRepo } from './quadro-agenda'

const ID = '11111111-1111-4111-8111-111111111111'
const MEMBROS: Membro[] = [
  { userId: 'ana', nome: 'Ana', papel: 'adulto' },
  { userId: 'beto', nome: 'Beto', papel: 'adulto' },
  { userId: 'leo', nome: 'Léo', papel: 'filho' },
  { userId: 'tab', nome: null, papel: 'quadro' },
]

function repo(o: Partial<AgendaRepo> = {}): AgendaRepo {
  return {
    contexto: async () => ({ casaId: 'casa', papel: 'adulto' }),
    membros: async () => MEMBROS,
    criar: vi.fn(async () => {}),
    responder: vi.fn(async () => true),
    compromissoDaCasa: async () => true,
    apagar: vi.fn(async () => {}),
    ...o,
  }
}
const base = { titulo: 'Jantar', dia: '2026-12-08' }

describe('criarCompromisso', () => {
  it('para todos: convida todo mundo, menos o tablet, e quem criou também responde', async () => {
    const r = repo()
    expect(await criarCompromisso(r, 'ana', base)).toEqual({ ok: true })
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.objectContaining({ titulo: 'Jantar', paraTodos: true }), ['ana', 'beto', 'leo'])
  })
  it('só adultos: convida só os adultos, inclusive quem criou', async () => {
    const r = repo()
    await criarCompromisso(r, 'ana', { ...base, soAdultos: true })
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.anything(), ['ana', 'beto'])
  })
  it('só alguns: grava os escolhidos e quem criou, sem repetir ninguém', async () => {
    const r = repo()
    await criarCompromisso(r, 'ana', { ...base, paraTodos: false, convidados: ['leo', 'leo'] })
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.anything(), ['ana', 'leo'])
  })
  it('só alguns, escolhendo também a si mesmo: quem criou entra uma vez só', async () => {
    const r = repo()
    await criarCompromisso(r, 'ana', { ...base, paraTodos: false, convidados: ['ana', 'beto'] })
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.anything(), ['ana', 'beto'])
  })
  it('recusa convidado de fora, o tablet, filho em surpresa e lista sem ninguém', async () => {
    const r = repo()
    expect((await criarCompromisso(r, 'ana', { ...base, paraTodos: false, convidados: ['estranho'] })).ok).toBe(false)
    expect((await criarCompromisso(r, 'ana', { ...base, paraTodos: false, convidados: ['tab'] })).ok).toBe(false)
    expect((await criarCompromisso(r, 'ana', { ...base, paraTodos: false, soAdultos: true, convidados: ['leo'] })).ok).toBe(false)
    expect((await criarCompromisso(r, 'ana', { ...base, paraTodos: false, convidados: [] })).ok).toBe(false)
    expect((await criarCompromisso(r, 'ana', { ...base, paraTodos: false, convidados: ['ana'] })).ok).toBe(false)
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('filho, tablet e sem acesso não criam', async () => {
    for (const ctx of [{ casaId: 'casa', papel: 'filho' as const }, { casaId: 'casa', papel: 'quadro' as const }, null]) {
      const r = repo({ contexto: async () => ctx })
      expect((await criarCompromisso(r, 'x', base)).ok).toBe(false)
      expect(r.criar).not.toHaveBeenCalled()
    }
  })
  it('dados inválidos param antes do banco', async () => {
    const r = repo()
    expect((await criarCompromisso(r, 'ana', { titulo: '', dia: '2026-12-08' })).ok).toBe(false)
    expect(r.criar).not.toHaveBeenCalled()
  })
})

describe('responderConvite', () => {
  it('grava a resposta da própria pessoa, com recado limpo', async () => {
    const r = repo({ contexto: async () => ({ casaId: 'casa', papel: 'filho' }) })
    expect(await responderConvite(r, 'leo', { compromissoId: ID, resposta: 'talvez', recado: '  depende  da prova ' })).toEqual({ ok: true })
    expect(r.responder).toHaveBeenCalledWith('casa', ID, 'leo', 'talvez', 'depende da prova')
  })
  it('sem convite, avisa', async () => {
    const r = repo({ responder: async () => false })
    expect((await responderConvite(r, 'ana', { compromissoId: ID, resposta: 'vou' })).ok).toBe(false)
  })
  it('recusa resposta inválida, id inválido, recado longo e o tablet', async () => {
    const r = repo()
    expect((await responderConvite(r, 'ana', { compromissoId: ID, resposta: 'sim' })).ok).toBe(false)
    expect((await responderConvite(r, 'ana', { compromissoId: 'x', resposta: 'vou' })).ok).toBe(false)
    expect((await responderConvite(r, 'ana', { compromissoId: ID, resposta: 'vou', recado: 'a'.repeat(141) })).ok).toBe(false)
    const t = repo({ contexto: async () => ({ casaId: 'casa', papel: 'quadro' }) })
    expect((await responderConvite(t, 'tab', { compromissoId: ID, resposta: 'vou' })).ok).toBe(false)
    expect(r.responder).not.toHaveBeenCalled()
    expect(t.responder).not.toHaveBeenCalled()
  })
})

describe('apagarCompromisso', () => {
  it('adulto apaga um da casa', async () => {
    const r = repo()
    expect(await apagarCompromisso(r, ID)).toEqual({ ok: true })
    expect(r.apagar).toHaveBeenCalledWith('casa', ID)
  })
  it('filho, tablet, compromisso de fora e id inválido não apagam', async () => {
    const f = repo({ contexto: async () => ({ casaId: 'casa', papel: 'filho' }) })
    const fora = repo({ compromissoDaCasa: async () => false })
    expect((await apagarCompromisso(f, ID)).ok).toBe(false)
    expect((await apagarCompromisso(fora, ID)).ok).toBe(false)
    expect((await apagarCompromisso(repo(), 'x')).ok).toBe(false)
    expect(f.apagar).not.toHaveBeenCalled()
    expect(fora.apagar).not.toHaveBeenCalled()
  })
})
