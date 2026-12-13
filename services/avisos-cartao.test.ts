import { describe, expect, it, vi } from 'vitest'
import type { PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import { montarAvisosDeCartao, type AvisosCartaoRepo, type DadosDaCasa } from './avisos-cartao'
import type { Envio } from './avisos-compromissos'

// Dados inventados; nada de valores reais no repositório.

const CFG = { fechamento: 30, vencimento: 7 }
const dados = (o: Partial<DadosDaCasa> = {}): DadosDaCasa => ({
  cartoes: [{ id: 'nu', nome: 'Nubank', faturaAtual: 100, limite: 1000, limiteDisponivel: 900, fechamento: null, vencimento: null }],
  casa: CFG,
  porCartao: {},
  faturas: [],
  pagas: [],
  transacoes: [],
  conferencia: 0,
  ...o,
})
const digitada = (total: number) => ({ contaId: 'nu', mes: '2026-12', total, fechamento: null, vencimento: null })
const PADRAO: PreferenciasDeAviso = { contas: true, compromissos: true, casa: true, cartao: true, resumo: true, valores: true }

// Repo falso: guarda as chaves como o banco faria (única por pessoa).
function repoFalso(porCasa: Record<string, DadosDaCasa | Error>, prefs: Record<string, Partial<PreferenciasDeAviso>> = {}, adultos: string[] = ['celio', 'gih']) {
  const gravados = new Set<string>()
  const repo: AvisosCartaoRepo = {
    casas: async () => Object.keys(porCasa).map((casaId) => ({ casaId, adultos })),
    dados: async (casaId) => {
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
    chavesDoUsuario: async (userId, prefixo) => [...gravados].filter((k) => k.startsWith(`${userId}|${prefixo}`)).map((k) => k.slice(userId.length + 1)),
    apagarChaves: async (userId, chaves) => { for (const c of chaves) gravados.delete(`${userId}|${c}`) },
  }
  return { repo, gravados }
}

describe('montarAvisosDeCartao', () => {
  it('fatura fechou sem total: um aviso separado para os dois adultos, e nunca repete no mesmo dia', async () => {
    const { repo } = repoFalso({ casa1: dados() })
    const r = await montarAvisosDeCartao(repo, '2026-11-30')
    expect(r.separados).toHaveLength(1)
    expect(r.separados[0].userIds.sort()).toEqual(['celio', 'gih'])
    expect(r.separados[0].aviso).toMatchObject({ titulo: 'Fatura fechou', url: '/contas/cartao' })
    expect((await montarAvisosDeCartao(repo, '2026-11-30')).separados).toEqual([])
  })

  it('fatura vence: texto com valor para quem quer e sem valor para quem desligou "Mostrar valores"', async () => {
    const { repo } = repoFalso({ casa1: dados({ faturas: [digitada(250)] }) }, { gih: { valores: false } })
    const r = await montarAvisosDeCartao(repo, '2026-12-06')
    const vence = r.separados.filter((s) => s.aviso.titulo === 'Fatura vence amanhã')
    expect(vence).toHaveLength(2)
    expect(vence.find((s) => s.userIds.includes('celio'))!.aviso.corpo).toContain('250,00')
    expect(vence.find((s) => s.userIds.includes('gih'))!.aviso.corpo).toBe('Nubank')
  })

  it('vence amanhã e vence hoje são avisos diferentes (cada um uma vez)', async () => {
    const { repo } = repoFalso({ casa1: dados({ faturas: [digitada(250)] }) })
    expect((await montarAvisosDeCartao(repo, '2026-12-06')).separados.map((s) => s.aviso.titulo)).toContain('Fatura vence amanhã')
    expect((await montarAvisosDeCartao(repo, '2026-12-07')).separados.map((s) => s.aviso.titulo)).toContain('Fatura vence hoje')
  })

  it('limite alto e fatura que não confere vão para o resumo, uma vez por fatura', async () => {
    const d = dados({ faturas: [digitada(250)], cartoes: [{ id: 'nu', nome: 'Nubank', faturaAtual: 100, limite: 1000, limiteDisponivel: 100, fechamento: null, vencimento: null }] })
    const { repo } = repoFalso({ casa1: d })
    const r = await montarAvisosDeCartao(repo, '2026-12-03')
    expect(r.resumo.get('celio')).toEqual(['Nubank em 90% do limite', expect.stringMatching(/^Fatura Nubank não confere \(R\$.*250,00 de diferença\)$/)])
    expect(r.separados).toEqual([])
    const depois = await montarAvisosDeCartao(repo, '2026-12-04')
    expect(depois.resumo.size).toBe(0)
  })

  it('quem desligou "Cartão e orçamento" não recebe nada, nem tem a chave reservada', async () => {
    const { repo, gravados } = repoFalso({ casa1: dados() }, { gih: { cartao: false } })
    const r = await montarAvisosDeCartao(repo, '2026-11-30')
    expect(r.separados[0].userIds).toEqual(['celio'])
    expect([...gravados].some((k) => k.startsWith('gih|'))).toBe(false)
  })

  it('sem cartão nenhum ligado, nada é lido', async () => {
    const dadosDaCasa = vi.fn(async () => dados())
    const { repo } = repoFalso({ casa1: dados() }, { celio: { cartao: false }, gih: { cartao: false } })
    repo.dados = dadosDaCasa
    expect(await montarAvisosDeCartao(repo, '2026-11-30')).toEqual({ separados: [], resumo: new Map() })
    expect(dadosDaCasa).not.toHaveBeenCalled()
  })

  it('uma casa com leitura falha não derruba as outras', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { repo } = repoFalso({ ruim: new Error('banco fora'), boa: dados() })
    const r = await montarAvisosDeCartao(repo, '2026-11-30')
    expect(r.separados).toHaveLength(1)
    erro.mockRestore()
  })

  describe('conferência pendente: só quando o total aumenta', () => {
    const dia = '2026-12-01'
    const linha = (r: Awaited<ReturnType<typeof montarAvisosDeCartao>>) => r.resumo.get('celio') ?? []

    it('a primeira vez avisa; o mesmo total no dia seguinte não', async () => {
      const f = repoFalso({ casa1: dados({ conferencia: 3 }) })
      expect(linha(await montarAvisosDeCartao(f.repo, dia))).toEqual(['Conferir lançamentos (3)'])
      expect(linha(await montarAvisosDeCartao(f.repo, dia))).toEqual([])
    })
    it('se cai (a pessoa resolveu), não avisa; se volta a subir, avisa de novo', async () => {
      const casas: Record<string, DadosDaCasa> = { casa1: dados({ conferencia: 3 }) }
      const f = repoFalso(casas)
      await montarAvisosDeCartao(f.repo, dia)
      casas.casa1 = dados({ conferencia: 1 })
      expect(linha(await montarAvisosDeCartao(f.repo, dia))).toEqual([])
      casas.casa1 = dados({ conferencia: 2 })
      expect(linha(await montarAvisosDeCartao(f.repo, dia))).toEqual(['Conferir lançamentos (2)'])
    })
    it('zerou: apaga a marca, e o próximo alerta avisa', async () => {
      const casas: Record<string, DadosDaCasa> = { casa1: dados({ conferencia: 2 }) }
      const f = repoFalso(casas)
      await montarAvisosDeCartao(f.repo, dia)
      casas.casa1 = dados({ conferencia: 0 })
      expect(linha(await montarAvisosDeCartao(f.repo, dia))).toEqual([])
      expect([...f.gravados].some((k) => k.includes('cartao:conf:'))).toBe(false)
      casas.casa1 = dados({ conferencia: 1 })
      expect(linha(await montarAvisosDeCartao(f.repo, dia))).toEqual(['Conferir lançamentos (1)'])
    })
  })
})
