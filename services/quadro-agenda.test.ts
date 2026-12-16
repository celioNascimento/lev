import { describe, expect, it, vi } from 'vitest'
import type { Compromisso, Membro } from '@/lib/quadro/agenda'
import type { AvisosDoQuadro } from './muse-avisos'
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

describe('criarCompromisso com "para quem"', () => {
  it('para outro adulto: só ele é convidado, o criador fica fora, vira só adultos e não é para todos', async () => {
    const r = repo({ criar: vi.fn(async () => 'novo-id') })
    const avisar = vi.fn(async () => {})
    expect(await criarCompromisso(r, 'ana', { ...base, paraQuem: 'beto' }, undefined, avisar)).toEqual({ ok: true, id: 'novo-id' })
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.objectContaining({ paraQuem: 'beto', soAdultos: true, paraTodos: false }), ['beto'], undefined)
    expect(avisar).toHaveBeenCalledWith(['beto'], expect.anything())
  })
  it('ignora o "todos" e os convidados que vierem junto: quem manda é o "para quem"', async () => {
    const r = repo()
    await criarCompromisso(r, 'ana', { ...base, paraQuem: 'beto', paraTodos: true, soAdultos: false, convidados: ['leo', 'ana'] })
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.objectContaining({ soAdultos: true, paraTodos: false }), ['beto'], undefined)
  })
  it('qualquer adulto cria para qualquer adulto, nos dois sentidos', async () => {
    const r = repo()
    await criarCompromisso(r, 'beto', { ...base, paraQuem: 'ana' })
    expect(r.criar).toHaveBeenCalledWith('casa', 'beto', expect.anything(), ['ana'], undefined)
  })
  it('recusa filho, tablet e quem não é da casa, sem gravar nada', async () => {
    const r = repo()
    for (const paraQuem of ['leo', 'tab', 'estranho', 42]) expect((await criarCompromisso(r, 'ana', { ...base, paraQuem })).ok).toBe(false)
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('para si mesmo vale a regra de hoje: nada de "para quem" gravado e quem criou também responde', async () => {
    const r = repo()
    await criarCompromisso(r, 'ana', { ...base, paraQuem: 'ana' })
    const gravado = (r.criar as ReturnType<typeof vi.fn>).mock.calls[0][2]
    expect(gravado.paraQuem).toBeUndefined()
    expect(gravado.paraTodos).toBe(true)
    expect((r.criar as ReturnType<typeof vi.fn>).mock.calls[0][3]).toEqual(['ana', 'beto', 'leo'])
  })
  it('vazio ou em branco é "a família" (como sempre foi)', async () => {
    const r = repo()
    await criarCompromisso(r, 'ana', { ...base, paraQuem: '  ' })
    await criarCompromisso(r, 'ana', { ...base, paraQuem: null })
    for (const c of (r.criar as ReturnType<typeof vi.fn>).mock.calls) expect(c[3]).toEqual(['ana', 'beto', 'leo'])
  })
  it('o plano escondido do Muse nunca ganha "para quem"', async () => {
    const r = repo()
    await criarCompromisso(r, 'ana', { ...base, soOCriador: true, paraQuem: 'beto' }, 'muse')
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.not.objectContaining({ paraQuem: 'beto' }), ['ana'], 'muse')
  })
  it('filho e tablet seguem sem poder criar, mesmo com "para quem"', async () => {
    const r = repo({ contexto: async () => ({ casaId: 'casa', papel: 'filho' }) })
    expect((await criarCompromisso(r, 'leo', { ...base, paraQuem: 'ana' })).ok).toBe(false)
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

describe('editarCompromisso com "para quem"', () => {
  const PARA_BETO: Compromisso = { ...ATUAL, soAdultos: true, paraTodos: false, paraQuem: 'beto' }
  const doBeto = (o: Partial<AgendaRepo> = {}) => repo({ compromisso: async () => ({ compromisso: PARA_BETO, convidados: ['beto'] }), ...o })
  const edicao = { id: ID, titulo: 'Dentista', dia: '2026-12-08', horaInicio: '19:00' }

  it('mantém só o "para quem" convidado e o criador fora, mesmo com convidados no pedido', async () => {
    const r = doBeto()
    expect(await editarCompromisso(r, { ...edicao, convidados: ['ana', 'leo'], paraTodos: true, soAdultos: false }, undefined, 'ana')).toEqual({ ok: true })
    expect(r.editar).toHaveBeenCalledWith('casa', ID, expect.objectContaining({ soAdultos: true, paraTodos: false }), { adicionar: [], remover: [], zerar: false })
  })
  it('outro adulto que edita não coloca o criador de volta nos convites', async () => {
    const r = doBeto()
    await editarCompromisso(r, edicao, undefined, 'beto')
    expect((r.editar as ReturnType<typeof vi.fn>).mock.calls[0][3].adicionar).toEqual([])
  })
  it('mudar o horário zera a resposta do "para quem"', async () => {
    const r = doBeto()
    await editarCompromisso(r, { ...edicao, horaInicio: '20:00' })
    expect((r.editar as ReturnType<typeof vi.fn>).mock.calls[0][3].zerar).toBe(true)
  })
  it('não dá para trocar, tirar ou incluir o "para quem" na edição', async () => {
    const r = doBeto()
    for (const paraQuem of ['ana', '', null, 7]) expect((await editarCompromisso(r, { ...edicao, paraQuem })).ok).toBe(false)
    expect(r.editar).not.toHaveBeenCalled()
    const comum = repo()
    expect((await editarCompromisso(comum, { ...edicao, paraQuem: 'beto' })).ok).toBe(false)
    expect(comum.editar).not.toHaveBeenCalled()
  })
  it('enviar o mesmo "para quem" passa', async () => {
    const r = doBeto()
    expect(await editarCompromisso(r, { ...edicao, paraQuem: 'beto' })).toEqual({ ok: true })
  })
  it('se a pessoa já não é adulta da casa, recusa e manda apagar e criar de novo', async () => {
    const r = doBeto({ membros: async () => MEMBROS.filter((m) => m.userId !== 'beto') })
    const res = await editarCompromisso(r, edicao)
    expect(res.ok).toBe(false)
    expect(r.editar).not.toHaveBeenCalled()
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

function avisosFalsos() {
  const confirmar = vi.fn(async () => {})
  const desfazer = vi.fn(async () => {})
  const a = { criado: vi.fn(async () => {}), editado: vi.fn(async () => {}), cancelando: vi.fn<AvisosDoQuadro['cancelando']>(async () => ({ confirmar, desfazer })) }
  return { a, confirmar, desfazer }
}

describe('avisos do Muse (docs/passagem-muse-avisos-adultos.md)', () => {
  it('criar para todos: avisa só os adultos, sem quem criou (filho e tablet nunca)', async () => {
    const { a } = avisosFalsos()
    await criarCompromisso(repo({ criar: vi.fn(async () => 'novo-id') }), 'ana', base, undefined, undefined, a)
    expect(a.criado).toHaveBeenCalledWith({ casaId: 'casa', compromissoId: 'novo-id', destinatarios: ['beto'] })
  })
  it('criar "para" outro adulto: só ele recebe', async () => {
    const { a } = avisosFalsos()
    await criarCompromisso(repo({ criar: vi.fn(async () => 'novo-id') }), 'ana', { ...base, paraQuem: 'beto' }, undefined, undefined, a)
    expect(a.criado).toHaveBeenCalledWith({ casaId: 'casa', compromissoId: 'novo-id', destinatarios: ['beto'] })
  })
  it('plano escondido do Muse (só o criador) não avisa ninguém', async () => {
    const { a } = avisosFalsos()
    await criarCompromisso(repo({ criar: vi.fn(async () => 'novo-id') }), 'ana', { ...base, soOCriador: true }, 'muse', undefined, a)
    expect(a.criado).toHaveBeenCalledWith({ casaId: 'casa', compromissoId: 'novo-id', destinatarios: [] })
  })
  it('sem id devolvido pelo banco, nada de aviso; pedido recusado também não avisa', async () => {
    const { a } = avisosFalsos()
    await criarCompromisso(repo(), 'ana', base, undefined, undefined, a)
    await criarCompromisso(repo(), 'ana', { ...base, paraQuem: 'leo' }, undefined, undefined, a)
    expect(a.criado).not.toHaveBeenCalled()
  })
  it('editar mudando a hora: passa antes e depois (sem o criador e sem quem editou) e "mudou"', async () => {
    const { a } = avisosFalsos()
    const r = repo()
    await editarCompromisso(r, { ...base, id: ID, horaInicio: '20:00' }, undefined, 'beto', a)
    expect(a.editado).toHaveBeenCalledWith(expect.objectContaining({ casaId: 'casa', compromissoId: ID, antes: [], depois: [], mudou: true }))
  })
  it('editar sem mudar dia, hora nem local: "mudou" falso', async () => {
    const { a } = avisosFalsos()
    await editarCompromisso(repo(), { ...base, id: ID, titulo: 'Jantar com a família', dia: ATUAL.dia, horaInicio: ATUAL.horaInicio }, undefined, undefined, a)
    expect(a.editado).toHaveBeenCalledWith(expect.objectContaining({ mudou: false, antes: ['beto'], depois: expect.any(Array) }))
  })
  it('editar compromisso "para" outro adulto: a pessoa continua como destinatária', async () => {
    const { a } = avisosFalsos()
    const r = repo({ compromisso: async () => ({ compromisso: { ...ATUAL, paraQuem: 'beto', soAdultos: true, paraTodos: false }, convidados: ['beto'] }) })
    await editarCompromisso(r, { ...base, id: ID, dia: '2026-12-09' }, undefined, 'ana', a)
    expect(a.editado).toHaveBeenCalledWith(expect.objectContaining({ antes: ['beto'], depois: ['beto'], mudou: true }))
  })
  it('apagar: grava o cancelamento antes de apagar e confirma depois', async () => {
    const { a, confirmar, desfazer } = avisosFalsos()
    const ordem: string[] = []
    a.cancelando.mockImplementation(async () => { ordem.push('avisos'); return { confirmar: async () => { ordem.push('confirmar') }, desfazer } })
    const r = repo({ apagar: vi.fn(async () => { ordem.push('apagar') }) })
    expect(await apagarCompromisso(r, ID, a)).toEqual({ ok: true })
    expect(ordem).toEqual(['avisos', 'apagar', 'confirmar'])
    expect(a.cancelando).toHaveBeenCalledWith({ casaId: 'casa', compromissoId: ID, minimo: { titulo: 'Jantar', dia: '2026-12-08', horaInicio: '19:00' } })
    expect(desfazer).not.toHaveBeenCalled()
    void confirmar
  })
  it('apagar que falha desfaz o cancelamento e repassa o erro', async () => {
    const { a, confirmar, desfazer } = avisosFalsos()
    const r = repo({ apagar: vi.fn(async () => { throw new Error('banco') }) })
    await expect(apagarCompromisso(r, ID, a)).rejects.toThrow('banco')
    expect(desfazer).toHaveBeenCalled()
    expect(confirmar).not.toHaveBeenCalled()
  })
  it('apagar sem permissão ou de outra casa não toca nos avisos', async () => {
    const { a } = avisosFalsos()
    await apagarCompromisso(repo({ contexto: async () => ({ casaId: 'casa', papel: 'filho' }) }), ID, a)
    await apagarCompromisso(repo({ compromissoDaCasa: async () => false }), ID, a)
    expect(a.cancelando).not.toHaveBeenCalled()
  })
  it('sem o gancho (testes, chamadas antigas) tudo segue como antes', async () => {
    const r = repo()
    expect(await apagarCompromisso(r, ID)).toEqual({ ok: true })
    expect(r.apagar).toHaveBeenCalled()
  })
})

describe('trava de data passada', () => {
  const HOJE = '2026-12-16'
  it('criar num dia que já passou é recusado e nada é gravado', async () => {
    const r = repo()
    const res = await criarCompromisso(r, 'ana', { ...base, dia: '2026-12-11' }, undefined, undefined, undefined, HOJE)
    expect(res).toEqual({ ok: false, erro: 'Essa data já passou. Escolha hoje ou um dia à frente.' })
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('criar para hoje ou à frente passa', async () => {
    expect((await criarCompromisso(repo(), 'ana', { ...base, dia: HOJE }, undefined, undefined, undefined, HOJE)).ok).toBe(true)
    expect((await criarCompromisso(repo(), 'ana', { ...base, dia: '2027-01-11' }, undefined, undefined, undefined, HOJE)).ok).toBe(true)
  })
  it('sem "hoje" a conferência não roda (pedidos do Muse)', async () => {
    expect((await criarCompromisso(repo(), 'ana', { ...base, dia: '2020-01-01' })).ok).toBe(true)
  })
  it('editar para um dia que já passou é recusado', async () => {
    const r = repo()
    const res = await editarCompromisso(r, { id: ID, titulo: 'Jantar', dia: '2026-12-10', horaInicio: '19:00' }, undefined, undefined, undefined, HOJE)
    expect(res.ok).toBe(false)
    expect(r.editar).not.toHaveBeenCalled()
  })
  it('editar o texto de um compromisso antigo, sem mudar o dia, continua valendo', async () => {
    const r = repo()
    expect(await editarCompromisso(r, { id: ID, titulo: 'Jantar novo', dia: '2026-12-08', horaInicio: '19:00' }, undefined, undefined, undefined, HOJE)).toEqual({ ok: true })
  })
})

describe('compromissos dos filhos (docs/passagem-compromissos-dos-filhos.md)', () => {
  const FILHO = 'leo'
  const DE_FILHOS: Compromisso = { ...ATUAL, soAdultos: true, paraTodos: false, filhos: [FILHO] }

  it('criar: só adulto/ninguém convidado/sem resposta; grava os filhos e devolve o id; sem aviso de convite', async () => {
    const r = repo({ criar: vi.fn(async () => 'novo-id') })
    const avisar = vi.fn(async () => {})
    const { a } = avisosFalsos()
    expect(await criarCompromisso(r, 'ana', { ...base, titulo: 'Dentista', filhos: [FILHO] }, undefined, avisar, a)).toEqual({ ok: true, id: 'novo-id' })
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.objectContaining({ titulo: 'Dentista', soAdultos: true, paraTodos: false, filhos: [FILHO] }), [], undefined)
    expect(avisar).not.toHaveBeenCalled()
    expect(a.criado).not.toHaveBeenCalled()
  })
  it('criar: vários filhos, mesmo vindo "para todos" ou "só alguns"', async () => {
    const r = repo()
    await criarCompromisso(r, 'ana', { ...base, paraTodos: false, convidados: ['beto'], filhos: [FILHO] })
    expect(r.criar).toHaveBeenCalledWith('casa', 'ana', expect.objectContaining({ soAdultos: true, paraTodos: false, filhos: [FILHO] }), [], undefined)
  })
  it('criar: recusa adulto no lugar de filho, tablet, gente de fora e filhos junto com "para quem"', async () => {
    for (const filhos of [['beto'], ['tab'], ['de-fora'], 'leo', [42]]) {
      const r = repo()
      expect((await criarCompromisso(r, 'ana', { ...base, filhos })).ok, JSON.stringify(filhos)).toBe(false)
      expect(r.criar).not.toHaveBeenCalled()
    }
    const r = repo()
    expect((await criarCompromisso(r, 'ana', { ...base, filhos: [FILHO], paraQuem: 'beto' })).ok).toBe(false)
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('criar: o Muse (e o plano escondido dele) nunca cria compromisso de filhos', async () => {
    const r = repo()
    expect((await criarCompromisso(r, 'ana', { ...base, filhos: [FILHO] }, 'muse')).ok).toBe(false)
    expect((await criarCompromisso(r, 'ana', { ...base, filhos: [FILHO], soOCriador: true })).ok).toBe(false)
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('criar: filho e tablet não criam (só adulto)', async () => {
    const r = repo({ contexto: async () => ({ casaId: 'casa', papel: 'filho' }) })
    expect((await criarCompromisso(r, 'leo', { ...base, filhos: [FILHO] })).ok).toBe(false)
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('criar sem filhos: nada muda (sem a chave "filhos" no que é gravado)', async () => {
    const r = repo()
    await criarCompromisso(r, 'ana', { ...base, filhos: [] })
    expect(vi.mocked(r.criar).mock.calls[0][2]).not.toHaveProperty('filhos')
  })

  it('editar: filho que não é da casa é recusado', async () => {
    const r = repo({ compromisso: async () => ({ compromisso: DE_FILHOS, convidados: [] }) })
    expect((await editarCompromisso(r, { ...base, id: ID, filhos: [FILHO, 'mia'] })).ok).toBe(false)
    expect(r.editar).not.toHaveBeenCalled()
  })
  it('editar: filho novo da casa entra; convites e respostas ficam como estão; nada vai ao Muse', async () => {
    const membros: Membro[] = [...MEMBROS, { userId: 'mia', nome: 'Mia', papel: 'filho' }]
    const r = repo({ membros: async () => membros, compromisso: async () => ({ compromisso: DE_FILHOS, convidados: [] }) })
    const avisar = vi.fn(async () => {})
    const { a } = avisosFalsos()
    expect(await editarCompromisso(r, { ...base, id: ID, filhos: [FILHO, 'mia'] }, avisar, 'ana', a)).toEqual({ ok: true })
    expect(r.editar).toHaveBeenCalledWith('casa', ID, expect.objectContaining({ soAdultos: true, paraTodos: false, filhos: [FILHO, 'mia'] }), { adicionar: [], remover: [], zerar: false })
    expect(avisar).not.toHaveBeenCalled()
    expect(a.editado).not.toHaveBeenCalled()
  })
  it('editar sem mandar filhos mantém os de agora; sem nenhum, recusa', async () => {
    const r = repo({ compromisso: async () => ({ compromisso: DE_FILHOS, convidados: [] }) })
    expect((await editarCompromisso(r, { ...base, titulo: 'Dentista (novo horário)', id: ID })).ok).toBe(true)
    expect(r.editar).toHaveBeenCalledWith('casa', ID, expect.objectContaining({ titulo: 'Dentista (novo horário)', filhos: [FILHO] }), expect.anything())
    const r2 = repo({ compromisso: async () => ({ compromisso: DE_FILHOS, convidados: [] }) })
    expect((await editarCompromisso(r2, { ...base, id: ID, filhos: [] })).ok).toBe(false)
    expect(r2.editar).not.toHaveBeenCalled()
  })
  it('editar: compromisso comum não vira de filhos', async () => {
    const r = repo()
    expect((await editarCompromisso(r, { ...base, id: ID, filhos: [FILHO] })).ok).toBe(false)
    expect(r.editar).not.toHaveBeenCalled()
  })
  it('editar: filho não edita', async () => {
    const r = repo({ contexto: async () => ({ casaId: 'casa', papel: 'filho' }), compromisso: async () => ({ compromisso: DE_FILHOS, convidados: [] }) })
    expect((await editarCompromisso(r, { ...base, id: ID })).ok).toBe(false)
    expect(r.editar).not.toHaveBeenCalled()
  })
  it('apagar compromisso de filhos: não grava aviso de cancelamento do Muse', async () => {
    const { a } = avisosFalsos()
    const r = repo({ compromisso: async () => ({ compromisso: DE_FILHOS, convidados: [] }) })
    expect(await apagarCompromisso(r, ID, a)).toEqual({ ok: true })
    expect(a.cancelando).not.toHaveBeenCalled()
    expect(r.apagar).toHaveBeenCalledWith('casa', ID)
  })
  it('responder convite de compromisso de filhos: ninguém foi convidado', async () => {
    const r = repo({ responder: vi.fn(async () => false) })
    expect(await responderConvite(r, 'ana', { compromissoId: ID, resposta: 'vou' })).toEqual({ ok: false, erro: 'Você não foi convidado para este compromisso.' })
  })
})
