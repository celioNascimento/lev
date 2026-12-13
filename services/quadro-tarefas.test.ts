import { describe, expect, it, vi } from 'vitest'
import type { Membro } from '@/lib/quadro/agenda'
import type { PapelQuadro } from '@/lib/quadro/compras'
import type { Tarefa } from '@/lib/quadro/tarefas'
import { apagarTarefa, conferirTarefa, criarTarefa, editarTarefa, marcarTarefa, mudarPrivacidade, type TarefasRepo } from './quadro-tarefas'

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
const tar = (o: Partial<Tarefa> = {}): Tarefa => ({ id: T1, responsavelId: LEO, criadoPor: ANA, titulo: 'Dever', materia: 'Matemática', prazo: '2026-12-07', repeteSemanal: false, privada: false, feitaEm: null, conferidaEm: null, ...o })

function repo(papel: PapelQuadro | null, t: Tarefa | null = tar(), extras: Partial<TarefasRepo> = {}) {
  const r = {
    contexto: vi.fn(async () => (papel ? { casaId: 'casa', papel } : null)),
    membros: vi.fn(async () => MEMBROS),
    tarefa: vi.fn(async () => t),
    contarAbertas: vi.fn(async () => 0),
    criar: vi.fn(async () => {}),
    definirFeita: vi.fn(async () => true),
    conferir: vi.fn(async () => true),
    atualizar: vi.fn(async () => true),
    definirPrivada: vi.fn(async () => true),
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
    expect(r.criar).toHaveBeenCalledWith('casa', ANA, LEO, { titulo: 'Dever', materia: 'Matemática', prazo: '2026-12-07', repeteSemanal: false, privada: false, origemId: null })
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
    expect(r.criar).toHaveBeenCalledWith('casa', ANA, ANA, { titulo: 'Dever', materia: 'Matemática', prazo: '2026-12-14', repeteSemanal: true, privada: false, origemId: T1 })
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
    expect(r.criar).toHaveBeenCalledWith('casa', ANA, LEO, { titulo: 'Dever', materia: 'Matemática', prazo: '2026-12-14', repeteSemanal: true, privada: false, origemId: T1 })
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

const ed = (o: Record<string, unknown> = {}) => ({ id: T1, titulo: 'Dever novo', materia: 'Português', prazo: '2026-12-09', repeteSemanal: true, privada: true, responsavelId: LEO, ...o })

describe('tarefa privada', () => {
  it('cria já privada e a seguinte herda a privacidade', async () => {
    const r = repo('filho')
    await criarTarefa(r, LEO, nova({ privada: true }), HOJE)
    expect(r.criar).toHaveBeenCalledWith('casa', LEO, LEO, expect.objectContaining({ privada: true }))
    const r2 = repo('adulto', tar({ feitaEm: 'antes', repeteSemanal: true, privada: true }))
    await conferirTarefa(r2, ANA, T1, HOJE, AGORA)
    expect(r2.criar).toHaveBeenCalledWith('casa', ANA, LEO, expect.objectContaining({ privada: true }))
  })
  it('o irmão não enxerga nem mexe na tarefa privada (como se não existisse)', async () => {
    const privada = tar({ privada: true })
    const r = repo('filho', privada)
    expect((await marcarTarefa(r, BIA, { id: T1, feita: false }, HOJE, AGORA)).ok).toBe(false)
    expect((await apagarTarefa(r, BIA, T1)).ok).toBe(false)
    expect((await mudarPrivacidade(r, BIA, { id: T1, privada: false })).ok).toBe(false)
    expect((await editarTarefa(r, BIA, ed(), HOJE)).ok).toBe(false)
    expect(r.definirFeita).not.toHaveBeenCalled()
    expect(r.apagar).not.toHaveBeenCalled()
    expect(r.definirPrivada).not.toHaveBeenCalled()
    expect(r.atualizar).not.toHaveBeenCalled()
  })
  it('quem recebeu e o adulto mudam a privacidade; o tablet não', async () => {
    const a = repo('filho', tar())
    expect((await mudarPrivacidade(a, LEO, { id: T1, privada: true })).ok).toBe(true)
    expect(a.definirPrivada).toHaveBeenCalledWith('casa', T1, true)
    const b = repo('adulto', tar({ privada: true }))
    expect((await mudarPrivacidade(b, ANA, { id: T1, privada: false })).ok).toBe(true)
    expect((await mudarPrivacidade(repo('quadro'), TAB, { id: T1, privada: true })).ok).toBe(false)
    expect((await mudarPrivacidade(repo('adulto'), ANA, { id: T1, privada: 'sim' })).ok).toBe(false)
  })
  it('o irmão (outro filho) não muda a privacidade de tarefa pública que não é dele', async () => {
    const r = repo('filho', tar())
    expect((await mudarPrivacidade(r, BIA, { id: T1, privada: true })).ok).toBe(false)
    expect(r.definirPrivada).not.toHaveBeenCalled()
  })
})

describe('editarTarefa', () => {
  it('adulto edita tudo, inclusive passar para outro filho', async () => {
    const r = repo('adulto')
    expect(await editarTarefa(r, ANA, ed({ responsavelId: BIA }), HOJE)).toEqual({ ok: true })
    expect(r.atualizar).toHaveBeenCalledWith('casa', T1, { titulo: 'Dever novo', materia: 'Português', prazo: '2026-12-09', repeteSemanal: true, privada: true, responsavelId: BIA })
  })
  it('filho edita a tarefa que criou para si, mas não passa para o irmão', async () => {
    const dele = tar({ criadoPor: LEO })
    const r = repo('filho', dele)
    expect((await editarTarefa(r, LEO, ed(), HOJE)).ok).toBe(true)
    const r2 = repo('filho', dele)
    expect((await editarTarefa(r2, LEO, ed({ responsavelId: BIA }), HOJE)).ok).toBe(false)
    expect(r2.atualizar).not.toHaveBeenCalled()
  })
  it('filho não edita tarefa criada pelo adulto', async () => {
    const r = repo('filho', tar({ criadoPor: ANA }))
    expect((await editarTarefa(r, LEO, ed(), HOJE)).ok).toBe(false)
    expect(r.atualizar).not.toHaveBeenCalled()
  })
  it('prazo mudado precisa estar no futuro; prazo igual (mesmo atrasado) passa', async () => {
    const r = repo('adulto')
    expect((await editarTarefa(r, ANA, ed({ prazo: '2026-12-01' }), HOJE)).ok).toBe(false)
    const atrasada = repo('adulto', tar({ prazo: '2026-12-01' }))
    expect((await editarTarefa(atrasada, ANA, ed({ prazo: '2026-12-01', titulo: 'Corrigido' }), HOJE)).ok).toBe(true)
  })
  it('recusa tarefa conferida, tablet, responsável inválido e passar tarefa feita para outra pessoa', async () => {
    expect((await editarTarefa(repo('adulto', tar({ feitaEm: 'a', conferidaEm: 'b' })), ANA, ed(), HOJE)).ok).toBe(false)
    expect((await editarTarefa(repo('quadro'), TAB, ed(), HOJE)).ok).toBe(false)
    expect((await editarTarefa(repo('adulto'), ANA, ed({ responsavelId: TAB }), HOJE)).ok).toBe(false)
    expect((await editarTarefa(repo('adulto'), ANA, ed({ responsavelId: 'xyz' }), HOJE)).ok).toBe(false)
    const feita = repo('adulto', tar({ feitaEm: 'antes' }))
    expect((await editarTarefa(feita, ANA, ed({ responsavelId: BIA }), HOJE)).ok).toBe(false)
    expect((await editarTarefa(feita, ANA, ed(), HOJE)).ok).toBe(true)
  })
  it('se a conferência chegou no meio, não grava', async () => {
    const r = repo('adulto', tar(), { atualizar: vi.fn(async () => false) })
    expect((await editarTarefa(r, ANA, ed(), HOJE)).ok).toBe(false)
  })
})

describe('aviso da tarefa nova', () => {
  it('avisa quem recebeu a tarefa de outra pessoa', async () => {
    const avisar = vi.fn(async () => {})
    await criarTarefa(repo('adulto'), ANA, nova(), HOJE, avisar)
    expect(avisar).toHaveBeenCalledWith([LEO], expect.objectContaining({ corpo: 'Tarefa nova para você: Dever, até 07/12' }))
  })
  it('não avisa quem criou a tarefa para si mesmo', async () => {
    const avisar = vi.fn(async () => {})
    await criarTarefa(repo('filho'), LEO, nova(), HOJE, avisar)
    expect(avisar).not.toHaveBeenCalled()
  })
  it('na edição avisa só quando a tarefa passou para outra pessoa', async () => {
    const avisar = vi.fn(async () => {})
    await editarTarefa(repo('adulto'), ANA, { id: T1, ...nova({ responsavelId: BIA }) }, HOJE, avisar)
    expect(avisar).toHaveBeenCalledWith([BIA], expect.objectContaining({ tag: 'quadro-tarefa' }))
    avisar.mockClear()
    await editarTarefa(repo('adulto'), ANA, { id: T1, ...nova({ responsavelId: LEO, titulo: 'Dever novo' }) }, HOJE, avisar)
    expect(avisar).not.toHaveBeenCalled()
  })
  it('não avisa se a criação foi recusada', async () => {
    const avisar = vi.fn(async () => {})
    await criarTarefa(repo('filho'), LEO, nova({ responsavelId: BIA }), HOJE, avisar)
    expect(avisar).not.toHaveBeenCalled()
  })
})
