import { describe, expect, it } from 'vitest'
import type { PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import type { VencimentoParaAvisar } from '@/lib/veiculos/avisos-vencimentos'
import { montarAvisosDeVencimentos, type AvisosVencimentosRepo } from './avisos-vencimentos'
import type { Envio } from './avisos-compromissos'

// Dados inventados; nada de valores reais no repositório.

const HOJE = '2026-12-13'
const venc = (o: Partial<VencimentoParaAvisar> = {}): VencimentoParaAvisar => ({
  id: 'v1', veiculoId: 'car1', apelido: 'Gol', tipo: 'ipva', nome: null, venceEm: '2026-12-14', contaId: null, arquivado: false, ...o,
})
const PADRAO: PreferenciasDeAviso = { contas: true, compromissos: true, casa: true, cartao: true, resumo: true, valores: true }

function repoFalso(porCasa: Record<string, VencimentoParaAvisar[] | Error>, prefs: Record<string, Partial<PreferenciasDeAviso>> = {}, adultos: string[] = ['celio', 'gih']) {
  const gravados = new Set<string>()
  const repo: AvisosVencimentosRepo = {
    casas: async () => Object.keys(porCasa).map((casaId) => ({ casaId, adultos })),
    vencimentos: async (casaId) => {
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
  return repo
}

describe('montarAvisosDeVencimentos', () => {
  it('véspera sai em aviso próprio para os dois adultos, sem valor', async () => {
    const r = await montarAvisosDeVencimentos(repoFalso({ casa1: [venc()] }), HOJE)
    expect(r.separados).toHaveLength(1)
    expect(r.separados[0].userIds).toEqual(['celio', 'gih'])
    expect(r.separados[0].aviso).toMatchObject({ titulo: 'Vencimento amanhã', corpo: 'IPVA · Gol vence amanhã' })
    expect(r.resumo.size).toBe(0)
  })

  it('30 e 7 dias vão para o resumo, não em aviso próprio', async () => {
    const r = await montarAvisosDeVencimentos(repoFalso({ casa1: [venc({ id: 'a', venceEm: '2026-12-20' }), venc({ id: 'b', tipo: 'seguro', venceEm: '2027-01-12' })] }), HOJE)
    expect(r.separados).toHaveLength(0)
    expect(r.resumo.get('celio')).toEqual(['IPVA · Gol vence em 7 dias', 'Seguro · Gol vence em 30 dias'])
    expect(r.resumo.get('gih')).toHaveLength(2)
  })

  it('não repete: a segunda rodada do mesmo dia não avisa de novo', async () => {
    const repo = repoFalso({ casa1: [venc()] })
    await montarAvisosDeVencimentos(repo, HOJE)
    const r = await montarAvisosDeVencimentos(repo, HOJE)
    expect(r.separados).toHaveLength(0)
  })

  it('só avisa quem mantém ligada a chave de contas', async () => {
    const r = await montarAvisosDeVencimentos(repoFalso({ casa1: [venc()] }, { gih: { contas: false } }), HOJE)
    expect(r.separados[0].userIds).toEqual(['celio'])
  })

  it('ninguém com a chave ligada: nada é lido nem avisado', async () => {
    const r = await montarAvisosDeVencimentos(repoFalso({ casa1: [venc()] }, { celio: { contas: false }, gih: { contas: false } }), HOJE)
    expect(r.separados).toHaveLength(0)
    expect(r.resumo.size).toBe(0)
  })

  it('com conta a pagar ligada ou veículo arquivado, não avisa', async () => {
    const r = await montarAvisosDeVencimentos(repoFalso({ casa1: [venc({ contaId: 'c1' }), venc({ id: 'x', arquivado: true })] }), HOJE)
    expect(r.separados).toHaveLength(0)
  })

  it('uma casa com leitura falha não derruba as outras', async () => {
    const r = await montarAvisosDeVencimentos(repoFalso({ ruim: new Error('falhou'), boa: [venc()] }), HOJE)
    expect(r.separados).toHaveLength(1)
  })
})
