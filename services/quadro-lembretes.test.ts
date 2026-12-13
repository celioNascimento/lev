import { describe, expect, it, vi } from 'vitest'
import type { Membro } from '@/lib/quadro/agenda'
import type { PapelQuadro } from '@/lib/quadro/compras'
import type { Lembrete } from '@/lib/quadro/lembretes'
import { apagarLembrete, criarLembrete, desfazerLembrete, editarLembrete, marcarLembrete, type LembretesRepo } from './quadro-lembretes'

const HOJE = '2026-12-04'
const AGORA = '2026-12-04T12:00:00.000Z'
const ANA = '11111111-1111-4111-8111-111111111111'
const BETO = '22222222-2222-4222-8222-222222222222'
const LEO = '33333333-3333-4333-8333-333333333333'
const BIA = '44444444-4444-4444-8444-444444444444'
const TAB = '55555555-5555-4555-8555-555555555555'
const L1 = '66666666-6666-4666-8666-666666666666'
const MEMBROS: Membro[] = [
  { userId: ANA, nome: 'Ana', papel: 'adulto' },
  { userId: BETO, nome: 'Beto', papel: 'adulto' },
  { userId: LEO, nome: 'Léo', papel: 'filho' },
  { userId: BIA, nome: 'Bia', papel: 'filho' },
  { userId: TAB, nome: 'Sala', papel: 'quadro' },
]
const lem = (o: Partial<Lembrete> = {}): Lembrete => ({ id: L1, responsavelId: LEO, criadoPor: ANA, titulo: 'Levar o uniforme', dia: '2026-12-05', ancora: '2026-12-05', hora: null, repete: 'nao', daFamilia: false, feitoEm: null, ...o })

function repo(papel: PapelQuadro | null, l: Lembrete | null = lem(), extras: Partial<LembretesRepo> = {}) {
  return {
    contexto: vi.fn(async () => (papel ? { casaId: 'casa', papel } : null)),
    membros: vi.fn(async () => MEMBROS),
    lembrete: vi.fn(async () => l),
    contarAbertos: vi.fn(async () => 0),
    criar: vi.fn(async () => {}),
    atualizar: vi.fn(async () => true),
    concluir: vi.fn(async () => true),
    avancar: vi.fn(async () => true),
    desfazer: vi.fn(async () => true),
    apagar: vi.fn(async () => {}),
    ...extras,
  }
}

const novo = (o: Record<string, unknown> = {}) => ({ titulo: 'Levar o uniforme', dia: '2026-12-05', hora: '07:30', repete: 'nao', daFamilia: false, responsavelId: LEO, ...o })

describe('criarLembrete', () => {
  it('adulto cria para um filho', async () => {
    const r = repo('adulto')
    expect(await criarLembrete(r, ANA, novo(), HOJE)).toEqual({ ok: true })
    expect(r.criar).toHaveBeenCalledWith('casa', ANA, LEO, { titulo: 'Levar o uniforme', dia: '2026-12-05', hora: '07:30', repete: 'nao', daFamilia: false })
  })
  it('adulto cria da família', async () => {
    const r = repo('adulto')
    expect((await criarLembrete(r, ANA, novo({ daFamilia: true, responsavelId: ANA }), HOJE)).ok).toBe(true)
    expect(r.criar).toHaveBeenCalledWith('casa', ANA, ANA, expect.objectContaining({ daFamilia: true }))
  })
  it('filho cria só para si, e só pessoal', async () => {
    expect((await criarLembrete(repo('filho'), LEO, novo(), HOJE)).ok).toBe(true)
    const outro = repo('filho')
    expect((await criarLembrete(outro, LEO, novo({ responsavelId: BIA }), HOJE)).ok).toBe(false)
    const familia = repo('filho')
    const x = await criarLembrete(familia, LEO, novo({ daFamilia: true }), HOJE)
    expect(x.ok).toBe(false)
    expect(outro.criar).not.toHaveBeenCalled()
    expect(familia.criar).not.toHaveBeenCalled()
  })
  it('tablet não cria', async () => {
    const r = repo('quadro')
    expect((await criarLembrete(r, TAB, novo({ responsavelId: TAB }), HOJE)).ok).toBe(false)
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('recusa responsável fora da família, o tablet ou id inválido', async () => {
    const r = repo('adulto')
    expect((await criarLembrete(r, ANA, novo({ responsavelId: '99999999-9999-4999-8999-999999999999' }), HOJE)).ok).toBe(false)
    expect((await criarLembrete(r, ANA, novo({ responsavelId: TAB }), HOJE)).ok).toBe(false)
    expect((await criarLembrete(r, ANA, novo({ responsavelId: 'xyz' }), HOJE)).ok).toBe(false)
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('dados inválidos são recusados antes de falar com o banco', async () => {
    const r = repo('adulto')
    expect((await criarLembrete(r, ANA, novo({ titulo: '' }), HOJE)).ok).toBe(false)
    expect(r.contexto).not.toHaveBeenCalled()
  })
  it('sem acesso confirmado ou com a lista cheia, recusa', async () => {
    expect((await criarLembrete(repo(null), ANA, novo(), HOJE)).ok).toBe(false)
    const cheia = repo('adulto', null, { contarAbertos: vi.fn(async () => 300) })
    expect((await criarLembrete(cheia, ANA, novo(), HOJE)).ok).toBe(false)
    expect(cheia.criar).not.toHaveBeenCalled()
  })
})

describe('marcarLembrete', () => {
  it('quem recebeu marca e o lembrete que não repete fica feito', async () => {
    const r = repo('filho')
    expect(await marcarLembrete(r, LEO, L1, HOJE, AGORA)).toEqual({ ok: true })
    expect(r.concluir).toHaveBeenCalledWith('casa', L1, AGORA)
    expect(r.avancar).not.toHaveBeenCalled()
  })
  it('lembrete que repete vai para a vez seguinte', async () => {
    const r = repo('filho', lem({ repete: 'semanal', dia: '2026-12-04', ancora: '2026-11-27' }))
    await marcarLembrete(r, LEO, L1, HOJE, AGORA)
    expect(r.avancar).toHaveBeenCalledWith('casa', L1, '2026-12-04', '2026-12-11')
    expect(r.concluir).not.toHaveBeenCalled()
  })
  it('quem criou não marca o lembrete dos outros', async () => {
    const r = repo('adulto')
    expect((await marcarLembrete(r, ANA, L1, HOJE, AGORA)).ok).toBe(false)
    expect(r.concluir).not.toHaveBeenCalled()
  })
  it('já feito: não faz nada de novo', async () => {
    const r = repo('filho', lem({ feitoEm: 'antes' }))
    expect((await marcarLembrete(r, LEO, L1, HOJE, AGORA)).ok).toBe(true)
    expect(r.concluir).not.toHaveBeenCalled()
  })
  it('lembrete pessoal de outra pessoa é como se não existisse', async () => {
    const r = repo('filho', lem())
    expect((await marcarLembrete(r, BIA, L1, HOJE, AGORA)).ok).toBe(false)
    expect((await desfazerLembrete(r, BIA, L1)).ok).toBe(false)
    expect((await apagarLembrete(r, BIA, L1)).ok).toBe(false)
    expect((await editarLembrete(r, BIA, { id: L1, ...novo() }, HOJE)).ok).toBe(false)
    expect(r.concluir).not.toHaveBeenCalled()
    expect(r.apagar).not.toHaveBeenCalled()
    expect(r.atualizar).not.toHaveBeenCalled()
  })
  it('tablet não mexe; id inválido é recusado', async () => {
    expect((await marcarLembrete(repo('quadro', lem({ daFamilia: true })), TAB, L1, HOJE, AGORA)).ok).toBe(false)
    expect((await marcarLembrete(repo('filho'), LEO, 'x', HOJE, AGORA)).ok).toBe(false)
    expect((await marcarLembrete(repo('filho', null), LEO, L1, HOJE, AGORA)).ok).toBe(false)
  })
})

describe('desfazerLembrete', () => {
  it('quem recebeu desfaz o que ficou feito', async () => {
    const r = repo('filho', lem({ feitoEm: 'antes' }))
    expect((await desfazerLembrete(r, LEO, L1)).ok).toBe(true)
    expect(r.desfazer).toHaveBeenCalledWith('casa', L1)
  })
  it('não feito: nada a desfazer; outra pessoa não desfaz', async () => {
    const r = repo('filho')
    expect((await desfazerLembrete(r, LEO, L1)).ok).toBe(true)
    expect(r.desfazer).not.toHaveBeenCalled()
    expect((await desfazerLembrete(repo('adulto', lem({ feitoEm: 'x' })), ANA, L1)).ok).toBe(false)
  })
})

describe('editarLembrete', () => {
  it('quem criou edita; muda para quem é e o tipo', async () => {
    const r = repo('adulto')
    expect(await editarLembrete(r, ANA, { id: L1, ...novo({ titulo: 'Novo', dia: '2026-12-09', responsavelId: BIA, daFamilia: true }) }, HOJE)).toEqual({ ok: true })
    expect(r.atualizar).toHaveBeenCalledWith('casa', L1, { titulo: 'Novo', dia: '2026-12-09', hora: '07:30', repete: 'nao', daFamilia: true, responsavelId: BIA })
  })
  it('adulto edita lembrete da família criado por outro adulto, mas não o pessoal', async () => {
    expect((await editarLembrete(repo('adulto', lem({ daFamilia: true, criadoPor: ANA })), BETO, { id: L1, ...novo({ responsavelId: BETO }) }, HOJE)).ok).toBe(true)
    expect((await editarLembrete(repo('adulto', lem({ criadoPor: ANA, responsavelId: ANA })), BETO, { id: L1, ...novo() }, HOJE)).ok).toBe(false)
  })
  it('o filho que recebeu o lembrete do adulto não edita', async () => {
    const r = repo('filho')
    expect((await editarLembrete(r, LEO, { id: L1, ...novo() }, HOJE)).ok).toBe(false)
    expect(r.atualizar).not.toHaveBeenCalled()
  })
  it('filho edita o próprio, sem passar para o irmão nem tornar da família', async () => {
    const dele = lem({ criadoPor: LEO })
    expect((await editarLembrete(repo('filho', dele), LEO, { id: L1, ...novo() }, HOJE)).ok).toBe(true)
    expect((await editarLembrete(repo('filho', dele), LEO, { id: L1, ...novo({ responsavelId: BIA }) }, HOJE)).ok).toBe(false)
    expect((await editarLembrete(repo('filho', dele), LEO, { id: L1, ...novo({ daFamilia: true }) }, HOJE)).ok).toBe(false)
  })
  it('dia mudado precisa estar no futuro; dia igual (mesmo atrasado) passa', async () => {
    expect((await editarLembrete(repo('adulto'), ANA, { id: L1, ...novo({ dia: '2026-12-01' }) }, HOJE)).ok).toBe(false)
    const atrasado = lem({ dia: '2026-12-01', ancora: '2026-12-01' })
    expect((await editarLembrete(repo('adulto', atrasado), ANA, { id: L1, ...novo({ dia: '2026-12-01', titulo: 'Corrigido' }) }, HOJE)).ok).toBe(true)
  })
  it('recusa já feito, tablet e gravação que chegou tarde', async () => {
    expect((await editarLembrete(repo('adulto', lem({ feitoEm: 'x' })), ANA, { id: L1, ...novo() }, HOJE)).ok).toBe(false)
    expect((await editarLembrete(repo('quadro'), TAB, { id: L1, ...novo() }, HOJE)).ok).toBe(false)
    expect((await editarLembrete(repo('adulto', lem(), { atualizar: vi.fn(async () => false) }), ANA, { id: L1, ...novo() }, HOJE)).ok).toBe(false)
  })
})

describe('apagarLembrete', () => {
  it('quem criou apaga; adulto apaga os da família; o filho não apaga o que o adulto criou', async () => {
    const a = repo('adulto')
    expect((await apagarLembrete(a, ANA, L1)).ok).toBe(true)
    expect(a.apagar).toHaveBeenCalledWith('casa', L1)
    expect((await apagarLembrete(repo('adulto', lem({ daFamilia: true })), BETO, L1)).ok).toBe(true)
    const f = repo('filho')
    expect((await apagarLembrete(f, LEO, L1)).ok).toBe(false)
    expect(f.apagar).not.toHaveBeenCalled()
    expect((await apagarLembrete(repo('filho', lem({ criadoPor: LEO })), LEO, L1)).ok).toBe(true)
  })
  it('tablet não apaga', async () => {
    expect((await apagarLembrete(repo('quadro', lem({ daFamilia: true })), TAB, L1)).ok).toBe(false)
  })
})

describe('aviso do lembrete novo', () => {
  it('avisa quem recebeu o lembrete de outra pessoa', async () => {
    const avisar = vi.fn(async () => {})
    await criarLembrete(repo('adulto'), ANA, novo(), HOJE, avisar)
    expect(avisar).toHaveBeenCalledWith([LEO], expect.objectContaining({ corpo: 'Lembrete novo para você: Levar o uniforme, 05/12 7h30' }))
  })
  it('não avisa quem criou o lembrete para si mesmo', async () => {
    const avisar = vi.fn(async () => {})
    await criarLembrete(repo('adulto'), ANA, novo({ responsavelId: ANA }), HOJE, avisar)
    expect(avisar).not.toHaveBeenCalled()
  })
  it('na edição avisa só quando o lembrete passou para outra pessoa', async () => {
    const avisar = vi.fn(async () => {})
    await editarLembrete(repo('adulto'), ANA, { id: L1, ...novo({ responsavelId: BIA }) }, HOJE, avisar)
    expect(avisar).toHaveBeenCalledWith([BIA], expect.objectContaining({ tag: 'quadro-lembrete' }))
    avisar.mockClear()
    await editarLembrete(repo('adulto'), ANA, { id: L1, ...novo({ responsavelId: LEO, titulo: 'Outro' }) }, HOJE, avisar)
    expect(avisar).not.toHaveBeenCalled()
  })
})
