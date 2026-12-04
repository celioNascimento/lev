import { describe, expect, it, vi } from 'vitest'
import type { Membro } from '@/lib/quadro/agenda'
import type { PapelQuadro } from '@/lib/quadro/compras'
import type { Tarefa } from '@/lib/quadro/tarefas'
import { apagarTarefa, conferirTarefa, criarTarefa, marcarTarefa, type TarefasRepo } from './quadro-tarefas'

const HOJE = '2026-12-04'
const AGORA = '2026-12-04T12:00:00.000Z'
const ANA = '11111111-1111-4111-8111-111111111111'
const BETO = '22222222-2222-4222-8222-222222222222'
const LEO = '33333333-3333-4333-8333-333333333333'
const BIA = '44444444-4444-4444-8444-444444444444'
const TAB = '55555555-5555-4555-8555-555555555555'
const T1 = '66666666-6666-4666-8666-666666666666'
const MEMBROS: Membro[] = [
  { userId: ANA, nome: 'Ana', papel: 'adulto' },
  { userId: BETO, nome: 'Beto', papel: 'adulto' },
  { userId: LEO, nome: 'Léo', papel: 'filho' },
  { userId: BIA, nome: 'Bia', papel: 'filho' },
  { userId: TAB, nome: 'Sala', papel: 'quadro' },
]
const tar = (o: Partial<Tarefa> = {}): Tarefa => ({ id: T1, responsavelId: LEO, criadoPor: ANA, titulo: 'Dever', materia: 'Matemática', prazo: '2026-12-07', repeteSemanal: false, feitaEm: null, conferidaEm: null, ...o })

function repo(papel: PapelQuadro | null, t: Tarefa | null = tar(), extras: Partial<TarefasRepo> = {}) {
  const r = {
    contexto: vi.fn(async () => (papel ? { casaId: 'casa', papel } : null)),
    membros: vi.fn(async () => MEMBROS),
    tarefa: vi.fn(async () => t),
    contarAbertas: vi.fn(async () => 0),
    criar: vi.fn(async () => {}),
    definirFeita: vi.fn(async () => true),
    conferir: vi.fn(async () => true),
    apagar: vi.fn(async () => {}),
    ...extras,
  }
  return r
}

const nova = (o: Record<string, unknown> = {}) => ({ titulo: 'Dever', materia: 'Matemática', prazo: '2026-12-07', repeteSemanal: false, responsavelId: LEO, ...o })

describe('criarTarefa', () => {
  it('adulto cria para um filho', async () => {
    const r = repo('adulto')
    expect(await criarTarefa(r, ANA, nova(), HOJE)).toEqual({ ok: true })
    expect(r.criar).toHaveBeenCalledWith('casa', ANA, LEO, { titulo: 'Dever', materia: 'Matemática', prazo: '2026-12-07', repeteSemanal: false, origemId: null })
  })
  it('filho cria só para si', async () => {
    const r = repo('filho')
    expect((await criarTarefa(r, LEO, nova(), HOJE)).ok).toBe(true)
    const r2 = repo('filho')
    const x = await criarTarefa(r2, LEO, nova({ responsavelId: BIA }), HOJE)
    expect(x.ok).toBe(false)
    expect(r2.criar).not.toHaveBeenCalled()
  })
  it('tablet não cria', async () => {
    const r = repo('quadro')
    expect((await criarTarefa(r, TAB, nova({ responsavelId: TAB }), HOJE)).ok).toBe(false)
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('recusa responsável fora da família ou o tablet', async () => {
    const r = repo('adulto')
    expect((await criarTarefa(r, ANA, nova({ responsavelId: '99999999-9999-4999-8999-999999999999' }), HOJE)).ok).toBe(false)
    expect((await criarTarefa(r, ANA, nova({ responsavelId: TAB }), HOJE)).ok).toBe(false)
    expect((await criarTarefa(r, ANA, nova({ responsavelId: 'xyz' }), HOJE)).ok).toBe(false)
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('recusa dados inválidos antes de falar com o banco', async () => {
    const r = repo('adulto')
    expect((await criarTarefa(r, ANA, nova({ titulo: '' }), HOJE)).ok).toBe(false)
    expect(r.contexto).not.toHaveBeenCalled()
  })
  it('sem acesso confirmado, recusa', async () => {
    expect((await criarTarefa(repo(null), ANA, nova(), HOJE)).ok).toBe(false)
  })
  it('recusa quando a lista está cheia', async () => {
    const r = repo('adulto', null, { contarAbertas: vi.fn(async () => 200) })
    expect((await criarTarefa(r, ANA, nova(), HOJE)).ok).toBe(false)
    expect(r.criar).not.toHaveBeenCalled()
  })
})

describe('marcarTarefa', () => {
  it('o filho marca como feita e a tarefa espera conferência', async () => {
    const r = repo('filho')
    expect(await marcarTarefa(r, LEO, { id: T1, feita: true }, HOJE, AGORA)).toEqual({ ok: true })
    expect(r.definirFeita).toHaveBeenCalledWith('casa', T1, AGORA)
    expect(r.conferir).not.toHaveBeenCalled()
  })
  it('outra pessoa não marca a tarefa do filho (nem o adulto: ele confere)', async () => {
    const r = repo('adulto')
    expect((await marcarTarefa(r, ANA, { id: T1, feita: true }, HOJE, AGORA)).ok).toBe(false)
    const r2 = repo('filho')
    expect((await marcarTarefa(r2, BIA, { id: T1, feita: true }, HOJE, AGORA)).ok).toBe(false)
    expect(r.definirFeita).not.toHaveBeenCalled()
    expect(r2.definirFeita).not.toHaveBeenCalled()
  })
  it('tarefa de adulto fecha ao marcar e cria a da semana seguinte', async () => {
    const r = repo('adulto', tar({ responsavelId: ANA, repeteSemanal: true }))
    expect((await marcarTarefa(r, ANA, { id: T1, feita: true }, HOJE, AGORA)).ok).toBe(true)
    expect(r.conferir).toHaveBeenCalledWith('casa', T1, ANA, AGORA, AGORA)
    expect(r.criar).toHaveBeenCalledWith('casa', ANA, ANA, { titulo: 'Dever', materia: 'Matemática', prazo: '2026-12-14', repeteSemanal: true, origemId: T1 })
  })
  it('já feita: não faz nada de novo', async () => {
    const r = repo('filho', tar({ feitaEm: 'antes' }))
    expect((await marcarTarefa(r, LEO, { id: T1, feita: true }, HOJE, AGORA)).ok).toBe(true)
    expect(r.definirFeita).not.toHaveBeenCalled()
  })
  it('o filho desmarca e o adulto devolve; outro filho não', async () => {
    const feita = tar({ feitaEm: 'antes' })
    const a = repo('filho', feita)
    await marcarTarefa(a, LEO, { id: T1, feita: false }, HOJE, AGORA)
    expect(a.definirFeita).toHaveBeenCalledWith('casa', T1, null)
    const b = repo('adulto', feita)
    await marcarTarefa(b, ANA, { id: T1, feita: false }, HOJE, AGORA)
    expect(b.definirFeita).toHaveBeenCalledWith('casa', T1, null)
    const c = repo('filho', feita)
    expect((await marcarTarefa(c, BIA, { id: T1, feita: false }, HOJE, AGORA)).ok).toBe(false)
  })
  it('tarefa conferida não muda mais', async () => {
    const r = repo('filho', tar({ feitaEm: 'a', conferidaEm: 'b' }))
    expect((await marcarTarefa(r, LEO, { id: T1, feita: false }, HOJE, AGORA)).ok).toBe(false)
    expect(r.definirFeita).not.toHaveBeenCalled()
  })
  it('tablet não mexe; id e valor inválidos são recusados', async () => {
    expect((await marcarTarefa(repo('quadro'), TAB, { id: T1, feita: true }, HOJE, AGORA)).ok).toBe(false)
    expect((await marcarTarefa(repo('filho'), LEO, { id: 'x', feita: true }, HOJE, AGORA)).ok).toBe(false)
    expect((await marcarTarefa(repo('filho'), LEO, { id: T1, feita: 'sim' }, HOJE, AGORA)).ok).toBe(false)
    expect((await marcarTarefa(repo('filho', null), LEO, { id: T1, feita: true }, HOJE, AGORA)).ok).toBe(false)
  })
})

describe('conferirTarefa', () => {
  it('o adulto confere a tarefa feita', async () => {
    const r = repo('adulto', tar({ feitaEm: 'antes' }))
    expect(await conferirTarefa(r, ANA, T1, HOJE, AGORA)).toEqual({ ok: true })
    expect(r.conferir).toHaveBeenCalledWith('casa', T1, ANA, AGORA)
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('se repete, cria a da semana seguinte com o prazo +7 e a mesma origem', async () => {
    const r = repo('adulto', tar({ feitaEm: 'antes', repeteSemanal: true }))
    await conferirTarefa(r, ANA, T1, HOJE, AGORA)
    expect(r.criar).toHaveBeenCalledWith('casa', ANA, LEO, { titulo: 'Dever', materia: 'Matemática', prazo: '2026-12-14', repeteSemanal: true, origemId: T1 })
  })
  it('conferência tardia pula para a próxima semana que ainda não passou', async () => {
    const r = repo('adulto', tar({ feitaEm: 'antes', repeteSemanal: true, prazo: '2026-11-02' }))
    await conferirTarefa(r, ANA, T1, HOJE, AGORA)
    expect(r.criar).toHaveBeenCalledWith('casa', ANA, LEO, expect.objectContaining({ prazo: '2026-12-07' }))
  })
  it('duas conferências ao mesmo tempo: só quem de fato conferiu cria a seguinte', async () => {
    const r = repo('adulto', tar({ feitaEm: 'antes', repeteSemanal: true }), { conferir: vi.fn(async () => false) })
    expect((await conferirTarefa(r, BETO, T1, HOJE, AGORA)).ok).toBe(true)
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('não cria a seguinte se o responsável saiu da família', async () => {
    const r = repo('adulto', tar({ feitaEm: 'antes', repeteSemanal: true, responsavelId: '99999999-9999-4999-8999-999999999999' }))
    await conferirTarefa(r, ANA, T1, HOJE, AGORA)
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('recusa filho, tablet, tarefa não feita; conferida de novo é ok sem repetir', async () => {
    expect((await conferirTarefa(repo('filho', tar({ feitaEm: 'a' })), LEO, T1, HOJE, AGORA)).ok).toBe(false)
    expect((await conferirTarefa(repo('quadro', tar({ feitaEm: 'a' })), TAB, T1, HOJE, AGORA)).ok).toBe(false)
    expect((await conferirTarefa(repo('adulto'), ANA, T1, HOJE, AGORA)).ok).toBe(false)
    const r = repo('adulto', tar({ feitaEm: 'a', conferidaEm: 'b' }))
    expect((await conferirTarefa(r, ANA, T1, HOJE, AGORA)).ok).toBe(true)
    expect(r.conferir).not.toHaveBeenCalled()
  })
})

describe('apagarTarefa', () => {
  it('adulto apaga qualquer uma', async () => {
    const r = repo('adulto')
    expect((await apagarTarefa(r, BETO, T1)).ok).toBe(true)
    expect(r.apagar).toHaveBeenCalledWith('casa', T1)
  })
  it('filho apaga só a que ele criou', async () => {
    const dele = repo('filho', tar({ criadoPor: LEO }))
    expect((await apagarTarefa(dele, LEO, T1)).ok).toBe(true)
    const doAdulto = repo('filho', tar({ criadoPor: ANA }))
    expect((await apagarTarefa(doAdulto, LEO, T1)).ok).toBe(false)
    expect(doAdulto.apagar).not.toHaveBeenCalled()
  })
  it('tablet não apaga', async () => {
    expect((await apagarTarefa(repo('quadro'), TAB, T1)).ok).toBe(false)
  })
})
