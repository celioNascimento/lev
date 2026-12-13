import { describe, expect, it } from 'vitest'
import type { PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import { avisarEstourosDaCasa, montarAvisosDeOrcamento, type AvisosOrcamentoRepo, type DadosDeOrcamento } from './avisos-orcamento'
import type { Envio } from './avisos-compromissos'

// Dados inventados; nada de valores reais no repositório.
const PADRAO: PreferenciasDeAviso = { contas: true, compromissos: true, casa: true, cartao: true, resumo: true, valores: true }
const dados = (gasto: number, teto = 100, grupo = 'Mercado'): DadosDeOrcamento => ({ folhas: [{ grupo, sub: null, total: gasto }], tetos: { orcamentos: { [grupo]: teto }, orcamentosSub: {} } })

function repoFalso(porCasa: Record<string, DadosDeOrcamento | Error>, prefs: Record<string, Partial<PreferenciasDeAviso>> = {}, adultos: string[] = ['celio', 'gih']) {
  const gravados = new Set<string>()
  const lidos: string[] = []
  const repo: AvisosOrcamentoRepo = {
    casas: async () => Object.keys(porCasa).map((casaId) => ({ casaId, adultos })),
    casa: async (casaId) => (casaId in porCasa ? { casaId, adultos } : null),
    dados: async (casaId) => {
      lidos.push(casaId)
      const d = porCasa[casaId]
      if (d instanceof Error) throw d
      return d
    },
    preferencias: async () => new Map(Object.entries(prefs).map(([u, p]) => [u, { ...PADRAO, ...p }])),
    reservar: async (envios: Envio[]) => {
      const novos: Envio[] = []
      for (const e of envios) {
        const k = `${e.userId}|${e.chave}`
        if (!gravados.has(k)) { gravados.add(k); novos.push(e) }
      }
      return novos
    },
  }
  return { repo, gravados, lidos }
}

const HOJE = '2026-12-13'

describe('montarAvisosDeOrcamento (8h)', () => {
  it('estourou: um aviso para os dois adultos, e não repete no mesmo mês', async () => {
    const { repo } = repoFalso({ casa1: dados(120) })
    const r = await montarAvisosDeOrcamento(repo, HOJE)
    expect(r.separados).toHaveLength(1)
    expect(r.separados[0].userIds.sort()).toEqual(['celio', 'gih'])
    expect(r.separados[0].aviso.titulo).toBe('Orçamento estourou')
    expect((await montarAvisosDeOrcamento(repo, '2026-12-14')).separados).toEqual([])
  })

  it('perto do teto vai para o resumo, uma vez; depois, estourar avisa na hora', async () => {
    const { repo } = repoFalso({ casa1: dados(85) })
    const r = await montarAvisosDeOrcamento(repo, HOJE)
    expect(r.separados).toEqual([])
    expect(r.resumo.get('celio')).toEqual(['Orçamento perto do teto: Mercado 85%'])
    expect((await montarAvisosDeOrcamento(repo, '2026-12-14')).resumo.size).toBe(0)
  })

  it('mês novo recomeça os avisos', async () => {
    const { repo } = repoFalso({ casa1: dados(120) })
    await montarAvisosDeOrcamento(repo, '2026-12-30')
    expect((await montarAvisosDeOrcamento(repo, '2027-01-02')).separados).toHaveLength(1)
  })

  it('valor só para quem mantém "Mostrar valores"; quem desligou recebe só o nome', async () => {
    const { repo } = repoFalso({ casa1: dados(120) }, { gih: { valores: false } })
    const r = await montarAvisosDeOrcamento(repo, HOJE)
    expect(r.separados).toHaveLength(2)
    expect(r.separados.find((s) => s.userIds.includes('celio'))!.aviso.corpo).toContain('120,00')
    expect(r.separados.find((s) => s.userIds.includes('gih'))!.aviso.corpo).toBe('Mercado')
  })

  it('quem desligou "Cartão e orçamento" não recebe nem tem a chave reservada', async () => {
    const { repo, gravados } = repoFalso({ casa1: dados(120) }, { gih: { cartao: false } })
    const r = await montarAvisosDeOrcamento(repo, HOJE)
    expect(r.separados[0].userIds).toEqual(['celio'])
    expect([...gravados].some((k) => k.startsWith('gih|'))).toBe(false)
  })

  it('todos desligados: nem lê a casa', async () => {
    const { repo, lidos } = repoFalso({ casa1: dados(120) }, { celio: { cartao: false }, gih: { cartao: false } })
    expect((await montarAvisosDeOrcamento(repo, HOJE)).separados).toEqual([])
    expect(lidos).toEqual([])
  })

  it('uma casa com leitura falha não derruba as outras', async () => {
    const { repo } = repoFalso({ ruim: new Error('falhou'), boa: dados(120) })
    const r = await montarAvisosDeOrcamento(repo, HOJE)
    expect(r.separados).toHaveLength(1)
  })

  it('teto alterado depois do aviso: estourar o teto novo avisa de novo', async () => {
    const casas: Record<string, DadosDeOrcamento> = { casa1: dados(120, 100) }
    const { repo } = repoFalso(casas)
    expect((await montarAvisosDeOrcamento(repo, HOJE)).separados).toHaveLength(1)
    casas.casa1 = dados(120, 800)
    expect((await montarAvisosDeOrcamento(repo, HOJE)).separados).toEqual([])
    casas.casa1 = dados(900, 800)
    expect((await montarAvisosDeOrcamento(repo, HOJE)).separados).toHaveLength(1)
  })
})

describe('avisarEstourosDaCasa (na hora)', () => {
  it('só o "estourou" e só daquela casa; "perto" continua para o resumo das 8h', async () => {
    const { repo, lidos } = repoFalso({ casa1: dados(85), casa2: dados(120) })
    expect(await avisarEstourosDaCasa(repo, 'casa1', HOJE)).toEqual([])
    expect(lidos).toEqual(['casa1'])
    const r = await montarAvisosDeOrcamento(repo, HOJE)
    expect(r.resumo.get('celio')).toEqual(['Orçamento perto do teto: Mercado 85%'])
  })

  it('avisa uma vez só: depois do aviso na hora, as 8h não repetem', async () => {
    const { repo } = repoFalso({ casa1: dados(120) })
    const agora = await avisarEstourosDaCasa(repo, 'casa1', HOJE)
    expect(agora).toHaveLength(1)
    expect(agora[0].userIds.sort()).toEqual(['celio', 'gih'])
    expect(await avisarEstourosDaCasa(repo, 'casa1', HOJE)).toEqual([])
    expect((await montarAvisosDeOrcamento(repo, HOJE)).separados).toEqual([])
  })

  it('importação em lote que estoura vários orçamentos gera um aviso só', async () => {
    const lote: DadosDeOrcamento = { folhas: [{ grupo: 'A', sub: null, total: 200 }, { grupo: 'B', sub: null, total: 200 }], tetos: { orcamentos: { A: 100, B: 100 }, orcamentosSub: {} } }
    const { repo } = repoFalso({ casa1: lote })
    const r = await avisarEstourosDaCasa(repo, 'casa1', HOJE)
    expect(r).toHaveLength(1)
    expect(r[0].aviso.titulo).toBe('2 orçamentos estouraram')
  })

  it('casa sem ninguém com o aviso ligado, ou leitura que falha: nada sai', async () => {
    const { repo } = repoFalso({ casa1: dados(120) })
    expect(await avisarEstourosDaCasa(repo, 'outra', HOJE)).toEqual([])
    const falha = repoFalso({ casa1: new Error('falhou') })
    await expect(avisarEstourosDaCasa(falha.repo, 'casa1', HOJE)).rejects.toThrow('falhou')
  })
})
