import { describe, expect, it, vi } from 'vitest'
import type { Compromisso, Membro } from '@/lib/quadro/agenda'
import { apagarCompromisso, criarCompromisso, editarCompromisso, responderConvite, type AgendaRepo } from './quadro-agenda'

const ID = '11111111-1111-4111-8111-111111111111'
const MEMBROS: Membro[] = [
  { userId: 'ana', nome: 'Ana', papel: 'adulto' },
  { userId: 'beto', nome: 'Beto', papel: 'adulto' },
  { userId: 'leo', nome: 'Léo', papel: 'filho' },
  { userId: 'tab', nome: null, papel: 'quadro' },
]

const ATUAL: Compromisso = { id: ID, titulo: 'Jantar', dia: '2026-12-08', horaInicio: '19:00', horaFim: null, local: null, repete: 'nao', repeteAte: null, soAdultos: false, paraTodos: true, criadoPor: 'ana' }

function repo(o: Partial<AgendaRepo> = {}): AgendaRepo {
  return {
    contexto: async () => ({ casaId: 'casa', papel: 'adulto' }),
    membros: async () => MEMBROS,
    criar: vi.fn(async () => {}),
    responder: vi.fn(async () => true),
    compromissoDaCasa: async () => true,
    apagar: vi.fn(async () => {}),
    compromisso: async () => ({ compromisso: ATUAL, convidados: ['ana', 'beto'] }),
    editar: vi.fn(async () => {}),
    ...o,
  }
}
const base = { titulo: 'Jantar', dia: '2026-12-08' }

describe('criarCompromisso', () => {
  it('soOCriador (plano escondido do Muse): só quem criou é convidado e nada é avisado; devolve o id criado', async () => {
    const r = repo({ criar: vi.fn(async () => 'novo-id') })
    const avisar = vi.fn(async () => {})
    expect(await criarCompromisso(r, 'ana', { ...base, soAdultos: true, paraTodos: false, soOCriador: true }, 'muse', avisar)).toEqual({ ok: true, id: 'novo-id' })
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.anything(), ['ana'], 'muse')
    expect(avisar).toHaveBeenCalledWith([], expect.anything())
  })
  it('soOCriador nunca convida os outros, nem filho, nem o outro adulto', async () => {
    const r = repo()
    await criarCompromisso(r, 'ana', { ...base, soAdultos: true, paraTodos: true, soOCriador: true })
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.anything(), ['ana'], undefined)
  })
  it('soOCriador por quem não pode ser convidado (filho) é recusado', async () => {
    const r = repo()
    const res = await criarCompromisso(r, 'leo', { ...base, soAdultos: true, soOCriador: true })
    expect(res.ok).toBe(false)
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('para todos: convida todo mundo, menos o tablet, e quem criou também responde', async () => {
    const r = repo()
    expect(await criarCompromisso(r, 'ana', base)).toEqual({ ok: true })
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.objectContaining({ titulo: 'Jantar', paraTodos: true }), ['ana', 'beto', 'leo'], undefined)
  })
  it('só adultos: convida só os adultos, inclusive quem criou', async () => {
    const r = repo()
    await criarCompromisso(r, 'ana', { ...base, soAdultos: true })
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.anything(), ['ana', 'beto'], undefined)
  })
  it('só alguns: grava os escolhidos e quem criou, sem repetir ninguém', async () => {
    const r = repo()
    await criarCompromisso(r, 'ana', { ...base, paraTodos: false, convidados: ['leo', 'leo'] })
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.anything(), ['ana', 'leo'], undefined)
  })
  it('só alguns, escolhendo também a si mesmo: quem criou entra uma vez só', async () => {
    const r = repo()
    await criarCompromisso(r, 'ana', { ...base, paraTodos: false, convidados: ['ana', 'beto'] })
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.anything(), ['ana', 'beto'], undefined)
  })
  it('grava a origem "muse" só quando o serviço de confirmação pede, e a pessoa que criou também responde', async () => {
    const r = repo()
    await criarCompromisso(r, 'ana', { ...base, paraTodos: true }, 'muse')
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.objectContaining({ titulo: 'Jantar' }), ['ana', 'beto', 'leo'], 'muse')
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

describe('editarCompromisso', () => {
  const edicao = { id: ID, titulo: 'Jantar', dia: '2026-12-08', horaInicio: '19:00' }
  it('qualquer adulto edita; mudar só o nome não zera respostas e o convite de quem criou continua', async () => {
    const r = repo({ contexto: async () => ({ casaId: 'casa', papel: 'adulto' }) })
    expect(await editarCompromisso(r, { ...edicao, titulo: 'Jantar de aniversário' })).toEqual({ ok: true })
    // "para todos": entra o Léo, que ainda não tinha convite; Ana (quem criou) e Beto ficam como estão.
    expect(r.editar).toHaveBeenCalledWith('casa', ID, expect.objectContaining({ titulo: 'Jantar de aniversário' }), { adicionar: ['leo'], remover: [], zerar: false })
  })
  it('mudou o dia ou a hora: zera as respostas', async () => {
    const r = repo()
    await editarCompromisso(r, { ...edicao, dia: '2026-12-10' })
    expect(r.editar).toHaveBeenLastCalledWith('casa', ID, expect.anything(), expect.objectContaining({ zerar: true }))
    await editarCompromisso(r, { ...edicao, horaInicio: '20:00' })
    expect(r.editar).toHaveBeenLastCalledWith('casa', ID, expect.anything(), expect.objectContaining({ zerar: true }))
  })
  it('só algumas pessoas: tira quem saiu da lista, mas nunca quem criou', async () => {
    const r = repo({ compromisso: async () => ({ compromisso: { ...ATUAL, paraTodos: false }, convidados: ['ana', 'beto', 'leo'] }) })
    await editarCompromisso(r, { ...edicao, paraTodos: false, convidados: ['leo'] })
    expect(r.editar).toHaveBeenCalledWith('casa', ID, expect.anything(), { adicionar: [], remover: ['beto'], zerar: false })
  })
  it('quem edita não é quem criou: o criador segue convidado e o editor só entra se for escolhido', async () => {
    const r = repo({ compromisso: async () => ({ compromisso: { ...ATUAL, criadoPor: 'beto', paraTodos: false }, convidados: ['beto', 'leo'] }) })
    await editarCompromisso(r, { ...edicao, paraTodos: false, convidados: ['leo'] })
    expect(r.editar).toHaveBeenCalledWith('casa', ID, expect.anything(), { adicionar: [], remover: [], zerar: false })
  })
  it('ligar "só adultos" retira o convite dos filhos', async () => {
    const r = repo({ compromisso: async () => ({ compromisso: ATUAL, convidados: ['ana', 'beto', 'leo'] }) })
    await editarCompromisso(r, { ...edicao, soAdultos: true })
    expect(r.editar).toHaveBeenCalledWith('casa', ID, expect.objectContaining({ soAdultos: true }), { adicionar: [], remover: ['leo'], zerar: false })
  })
  it('recusa filho em surpresa, lista sem ninguém, dados inválidos, id inválido e compromisso de fora', async () => {
    const r = repo()
    expect((await editarCompromisso(r, { ...edicao, paraTodos: false, soAdultos: true, convidados: ['leo'] })).ok).toBe(false)
    expect((await editarCompromisso(r, { ...edicao, paraTodos: false, convidados: [] })).ok).toBe(false)
    expect((await editarCompromisso(r, { ...edicao, paraTodos: false, convidados: ['ana'] })).ok).toBe(false)
    expect((await editarCompromisso(r, { ...edicao, titulo: '' })).ok).toBe(false)
    expect((await editarCompromisso(r, { ...edicao, id: 'x' })).ok).toBe(false)
    expect((await editarCompromisso(repo({ compromisso: async () => null }), edicao)).ok).toBe(false)
    expect(r.editar).not.toHaveBeenCalled()
  })
  it('filho, tablet e sem acesso não editam', async () => {
    for (const ctx of [{ casaId: 'casa', papel: 'filho' as const }, { casaId: 'casa', papel: 'quadro' as const }, null]) {
      const r = repo({ contexto: async () => ctx })
      expect((await editarCompromisso(r, edicao)).ok).toBe(false)
      expect(r.editar).not.toHaveBeenCalled()
    }
  })
})

describe('aviso do convite novo', () => {
  it('avisa todos os convidados, menos quem criou', async () => {
    const avisar = vi.fn(async () => {})
    await criarCompromisso(repo(), 'ana', base, undefined, avisar)
    expect(avisar).toHaveBeenCalledWith(['beto', 'leo'], expect.objectContaining({ corpo: expect.stringContaining('Convite: Jantar') }))
  })
  it('sem aviso configurado (padrão) não quebra e não avisa ninguém', async () => {
    expect(await criarCompromisso(repo(), 'ana', base)).toEqual({ ok: true })
  })
  it('não avisa quando a criação é recusada', async () => {
    const avisar = vi.fn(async () => {})
    await criarCompromisso(repo({ contexto: async () => ({ casaId: 'casa', papel: 'filho' }) }), 'leo', base, undefined, avisar)
    expect(avisar).not.toHaveBeenCalled()
  })
  it('na edição avisa só quem foi acrescentado agora, menos quem editou', async () => {
    const avisar = vi.fn(async () => {})
    await editarCompromisso(repo(), { ...base, id: ID, paraTodos: true }, avisar, 'ana')
    expect(avisar).toHaveBeenCalledWith(['leo'], expect.objectContaining({ tag: 'quadro-convite' }))
  })
  it('na edição sem convidado novo, o aviso vai vazio e não chega ninguém', async () => {
    const avisar = vi.fn(async () => {})
    await editarCompromisso(repo({ compromisso: async () => ({ compromisso: ATUAL, convidados: ['ana', 'beto', 'leo'] }) }), { ...base, id: ID, paraTodos: true }, avisar, 'ana')
    expect(avisar).toHaveBeenCalledWith([], expect.anything())
  })
})
