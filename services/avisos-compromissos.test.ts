import { describe, expect, it, vi } from 'vitest'
import type { Compromisso, Convite, Membro } from '@/lib/quadro/agenda'
import type { CompromissoParaAvisar, PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import type { AvisosCasaRepo } from './avisos-casa'
import { enviarAvisosDeCompromissos, montarExtrasDoResumo, type AvisosCompromissosRepo, type Envio } from './avisos-compromissos'

const membros: Membro[] = [
  { userId: 'celio', nome: null, papel: 'adulto' },
  { userId: 'gih', nome: null, papel: 'adulto' },
  { userId: 'leo', nome: null, papel: 'filho' },
]
const comp = (o: Partial<Compromisso> = {}): Compromisso => ({ id: 'c1', titulo: 'Cinema', dia: '2026-12-14', horaInicio: '19:00', horaFim: null, local: null, repete: 'nao', repeteAte: null, soAdultos: false, paraTodos: true, criadoPor: 'celio', ...o })
const item = (o: Partial<Compromisso> = {}): CompromissoParaAvisar => {
  const compromisso = comp(o)
  const convites: Convite[] = membros.map((m) => ({ compromissoId: compromisso.id, userId: m.userId, resposta: null, recado: null }))
  return { compromisso, convites, membros }
}

// Repo falso: guarda o que "já foi enviado" como o banco faria (chave única por pessoa).
function repoFalso(lista: CompromissoParaAvisar[], prefs: Record<string, Partial<PreferenciasDeAviso>> = {}) {
  const gravados = new Set<string>()
  const apagou: string[] = []
  const repo: AvisosCompromissosRepo = {
    compromissos: async () => lista,
    preferencias: async () => new Map(Object.entries(prefs).map(([u, p]) => [u, { contas: true, compromissos: true, casa: true, cartao: true, resumo: true, valores: true, ...p }])),
    reservar: async (envios: Envio[]) => {
      const novos: Envio[] = []
      for (const e of envios) {
        const k = `${e.userId}|${e.chave}`
        if (!gravados.has(k)) { gravados.add(k); novos.push(e) }
      }
      return novos
    },
    apagarEnviosAntes: async (dia) => { apagou.push(dia) },
  }
  return { repo, gravados, apagou }
}

describe('enviarAvisosDeCompromissos', () => {
  it('1 hora antes: um envio com todos que recebem o mesmo texto', async () => {
    const { repo } = repoFalso([item()])
    const avisar = vi.fn(async () => {})
    const r = await enviarAvisosDeCompromissos(repo, avisar, { dia: '2026-12-14', hora: '18:10' })
    expect(r).toEqual({ umaHora: 3, vespera: 0 })
    expect(avisar).toHaveBeenCalledTimes(1)
    expect(avisar).toHaveBeenCalledWith(expect.arrayContaining(['celio', 'gih', 'leo']), expect.objectContaining({ corpo: 'Cinema às 19h.' }))
  })

  it('nunca repete: a rodada seguinte (5 minutos depois) não avisa de novo', async () => {
    const { repo } = repoFalso([item()])
    const avisar = vi.fn(async () => {})
    await enviarAvisosDeCompromissos(repo, avisar, { dia: '2026-12-14', hora: '18:10' })
    const r2 = await enviarAvisosDeCompromissos(repo, avisar, { dia: '2026-12-14', hora: '18:15' })
    expect(r2).toEqual({ umaHora: 0, vespera: 0 })
    expect(avisar).toHaveBeenCalledTimes(1)
  })

  it('quem desligou "compromissos" não recebe e nem fica marcado como avisado', async () => {
    const { repo, gravados } = repoFalso([item()], { gih: { compromissos: false } })
    const avisar = vi.fn(async () => {})
    await enviarAvisosDeCompromissos(repo, avisar, { dia: '2026-12-14', hora: '18:10' })
    expect(avisar).toHaveBeenCalledWith(['celio', 'leo'], expect.anything())
    expect([...gravados].some((k) => k.startsWith('gih|'))).toBe(false)
  })

  it('desligar o resumo ou as contas não tira o "1 hora antes"', async () => {
    const { repo } = repoFalso([item()], { gih: { resumo: false, contas: false } })
    const avisar = vi.fn(async () => {})
    const r = await enviarAvisosDeCompromissos(repo, avisar, { dia: '2026-12-14', hora: '18:10' })
    expect(r.umaHora).toBe(3)
  })

  it('véspera só na janela das 20h; fora dela nada sai', async () => {
    const { repo } = repoFalso([item({ dia: '2026-12-15', horaInicio: '08:30' })])
    const avisar = vi.fn(async () => {})
    expect(await enviarAvisosDeCompromissos(repo, avisar, { dia: '2026-12-14', hora: '19:55' })).toEqual({ umaHora: 0, vespera: 0 })
    const r = await enviarAvisosDeCompromissos(repo, avisar, { dia: '2026-12-14', hora: '20:00' })
    expect(r).toEqual({ umaHora: 0, vespera: 3 })
    expect(avisar).toHaveBeenCalledWith(expect.arrayContaining(['celio']), expect.objectContaining({ corpo: 'Amanhã: Cinema 8h30' }))
    // A rodada seguinte, ainda na janela, não repete.
    expect((await enviarAvisosDeCompromissos(repo, avisar, { dia: '2026-12-14', hora: '20:05' })).vespera).toBe(0)
  })

  it('sem nada para avisar, nem consulta preferências nem envia', async () => {
    const { repo } = repoFalso([item({ horaInicio: '23:00' })])
    const preferencias = vi.spyOn(repo, 'preferencias')
    const avisar = vi.fn(async () => {})
    const r = await enviarAvisosDeCompromissos(repo, avisar, { dia: '2026-12-14', hora: '10:00' })
    expect(r).toEqual({ umaHora: 0, vespera: 0 })
    expect(preferencias).not.toHaveBeenCalled()
    expect(avisar).not.toHaveBeenCalled()
  })

  it('faxina dos envios antigos só na primeira rodada depois das 3h, e uma falha dela não derruba o aviso', async () => {
    const { repo, apagou } = repoFalso([])
    const avisar = vi.fn(async () => {})
    await enviarAvisosDeCompromissos(repo, avisar, { dia: '2026-12-14', hora: '02:55' })
    expect(apagou).toEqual([])
    await enviarAvisosDeCompromissos(repo, avisar, { dia: '2026-12-14', hora: '03:00' })
    expect(apagou).toEqual(['2026-12-07'])
    await enviarAvisosDeCompromissos(repo, avisar, { dia: '2026-12-14', hora: '03:10' })
    expect(apagou).toHaveLength(1)
    repo.apagarEnviosAntes = async () => { throw new Error('falhou') }
    await expect(enviarAvisosDeCompromissos(repo, avisar, { dia: '2026-12-14', hora: '03:05' })).resolves.toEqual({ umaHora: 0, vespera: 0 })
  })

  it('erro ao ler os compromissos sobe (a rota responde 500)', async () => {
    const { repo } = repoFalso([])
    repo.compromissos = async () => { throw new Error('banco fora') }
    await expect(enviarAvisosDeCompromissos(repo, async () => {}, { dia: '2026-12-14', hora: '10:00' })).rejects.toThrow('banco fora')
  })
})

describe('montarExtrasDoResumo', () => {
  it('leva os compromissos do dia de cada pessoa, tira quem desligou o resumo e marca quem desligou as contas', async () => {
    const { repo } = repoFalso([item({ titulo: 'Dentista', horaInicio: '10:30' })], { gih: { resumo: false }, leo: { contas: false } })
    const extras = await montarExtrasDoResumo(repo, '2026-12-14')
    expect(extras.itens.get('celio')).toEqual([{ titulo: 'Dentista', hora: '10:30' }])
    expect(extras.itens.has('gih')).toBe(false)
    expect(extras.itens.get('leo')).toHaveLength(1)
    expect([...extras.contasDesligadas]).toEqual(['leo'])
  })
})

describe('montarExtrasDoResumo com a casa', () => {
  const casaRepo = (o: Partial<AvisosCasaRepo> = {}): AvisosCasaRepo => ({
    tarefas: async () => [{ casaId: 'c', tarefa: { responsavelId: 'celio', titulo: 'Dever', prazo: '2026-12-14', feitaEm: null, conferidaEm: null } }],
    lembretes: async () => [],
    membros: async () => [{ casaId: 'c', userId: 'celio', papel: 'adulto' }],
    ...o,
  })
  it('leva tarefas e lembretes do dia de quem mantém ligadas as chaves', async () => {
    const { repo } = repoFalso([])
    const extras = await montarExtrasDoResumo(repo, '2026-12-14', casaRepo())
    expect(extras.casa.get('celio')?.tarefas).toEqual([{ titulo: 'Dever', hora: null }])
  })
  it('quem desligou "casa" ou o resumo fica de fora', async () => {
    const a = await montarExtrasDoResumo(repoFalso([], { celio: { casa: false } }).repo, '2026-12-14', casaRepo())
    expect(a.casa.size).toBe(0)
    const b = await montarExtrasDoResumo(repoFalso([], { celio: { resumo: false } }).repo, '2026-12-14', casaRepo())
    expect(b.casa.size).toBe(0)
  })
  it('se ler tarefas e lembretes falha, o resumo sai só com o resto', async () => {
    const { repo } = repoFalso([item({ titulo: 'Dentista', horaInicio: '10:30' })])
    const extras = await montarExtrasDoResumo(repo, '2026-12-14', casaRepo({ tarefas: async () => { throw new Error('banco fora') } }))
    expect(extras.casa.size).toBe(0)
    expect(extras.itens.get('celio')).toHaveLength(1)
  })
})

describe('montarExtrasDoResumo: valores', () => {
  it('lista quem desligou "Mostrar valores"', async () => {
    const { repo } = repoFalso([], { gih: { valores: false } })
    const r = await montarExtrasDoResumo(repo, '2026-12-14')
    expect([...r.valoresDesligados]).toEqual(['gih'])
  })
})
