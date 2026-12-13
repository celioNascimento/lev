import { describe, expect, it } from 'vitest'
import type { PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import type { CnhParaAvisar, VeiculoParaAvisar } from '@/lib/veiculos/avisos-manutencao'
import { avisarManutencaoDoVeiculo, montarAvisosDeManutencao, type AvisosManutencaoRepo } from './avisos-manutencao'
import type { Envio } from './avisos-compromissos'

// Dados inventados.
const HOJE = '2026-12-13'
const PADRAO: PreferenciasDeAviso = { contas: true, compromissos: true, casa: true, cartao: true, resumo: true, valores: true }
const veiculo = (o: Partial<VeiculoParaAvisar> = {}): VeiculoParaAvisar => ({
  id: 'car1', apelido: 'Gol', tipo: 'carro', arquivado: false, kmAtual: { km: 51300, data: '2026-12-12' },
  planos: [{ planoId: 'p1', nome: 'Óleo', aCadaKm: 10000, aCadaMeses: 12, ultimo: { data: '2026-06-01', km: 41000 } }], ...o,
})

function repoFalso(d: { veiculos?: VeiculoParaAvisar[]; cnhs?: CnhParaAvisar[]; erroVeiculos?: boolean; prefs?: Record<string, Partial<PreferenciasDeAviso>>; adultos?: string[] }) {
  const gravados = new Set<string>()
  const repo: AvisosManutencaoRepo = {
    casas: async () => [{ casaId: 'casa1', adultos: d.adultos ?? ['celio', 'gih'] }],
    veiculos: async (_c, id) => {
      if (d.erroVeiculos) throw new Error('falhou')
      return (d.veiculos ?? []).filter((v) => !id || v.id === id)
    },
    cnhs: async () => d.cnhs ?? [],
    preferencias: async () => new Map(Object.entries(d.prefs ?? {}).map(([u, p]) => [u, { ...PADRAO, ...p }])),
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

describe('montarAvisosDeManutencao', () => {
  it('manutenção atrasada sai em aviso próprio para os dois adultos, uma vez só', async () => {
    const repo = repoFalso({ veiculos: [veiculo()] })
    const r = await montarAvisosDeManutencao(repo, HOJE)
    expect(r.separados).toHaveLength(1)
    expect(r.separados[0].userIds).toEqual(['celio', 'gih'])
    expect(r.separados[0].aviso.corpo).toBe('Óleo · Gol: passou 300 km')
    expect((await montarAvisosDeManutencao(repo, HOJE)).separados).toEqual([])
  })
  it('CNH de 90 dias vai para o resumo; só quem tem a chave de contas ligada recebe', async () => {
    const venceEm = new Date(Date.UTC(2026, 11, 13 + 90)).toISOString().slice(0, 10)
    const r = await montarAvisosDeManutencao(repoFalso({ cnhs: [{ id: 'c1', venceEm, contaId: null }], adultos: ['celio'], prefs: {} }), HOJE)
    expect(r.resumo.get('celio')).toEqual(['Sua CNH vence em 90 dias'])
    const desligado = await montarAvisosDeManutencao(repoFalso({ cnhs: [{ id: 'c1', venceEm, contaId: null }], adultos: ['celio'], prefs: { celio: { contas: false } } }), HOJE)
    expect(desligado.resumo.size).toBe(0)
  })
  it('lembrete de km entra no resumo; "perto" silencioso não aparece', async () => {
    const v = veiculo({ kmAtual: { km: 45000, data: '2026-11-01' } })
    const r = await montarAvisosDeManutencao(repoFalso({ veiculos: [v], adultos: ['celio'] }), HOJE)
    expect(r.resumo.get('celio')).toEqual(['Gol: sem registro de km há 42 dias'])
    expect(r.separados).toEqual([])
  })
  it('falha na leitura dos veículos não derruba a CNH', async () => {
    const venceEm = new Date(Date.UTC(2026, 11, 13 + 1)).toISOString().slice(0, 10)
    const r = await montarAvisosDeManutencao(repoFalso({ erroVeiculos: true, cnhs: [{ id: 'c1', venceEm, contaId: null }] }), HOJE)
    expect(r.separados).toHaveLength(1)
  })
})

describe('avisarManutencaoDoVeiculo', () => {
  it('avisa na hora só o que o km mudou e não repete depois, nem às 8h', async () => {
    const repo = repoFalso({ veiculos: [veiculo(), veiculo({ id: 'moto1', apelido: 'Moto', planos: [{ planoId: 'p2', nome: 'Óleo', aCadaKm: 10000, aCadaMeses: 12, ultimo: { data: '2026-06-01', km: 41000 } }] })] })
    const a = await avisarManutencaoDoVeiculo(repo, 'casa1', 'car1', HOJE)
    expect(a).toHaveLength(1)
    expect(a[0].aviso.corpo).toBe('Óleo · Gol: passou 300 km')
    expect(await avisarManutencaoDoVeiculo(repo, 'casa1', 'car1', HOJE)).toEqual([])
    const noite = await montarAvisosDeManutencao(repo, HOJE)
    expect(noite.separados.map((s) => s.aviso.corpo)).toEqual(['Óleo · Moto: passou 300 km'])
  })
  it('casa sem aviso ligado ou desconhecida não avisa', async () => {
    expect(await avisarManutencaoDoVeiculo(repoFalso({ veiculos: [veiculo()] }), 'outra', 'car1', HOJE)).toEqual([])
    expect(await avisarManutencaoDoVeiculo(repoFalso({ veiculos: [veiculo()], prefs: { celio: { contas: false }, gih: { contas: false } } }), 'casa1', 'car1', HOJE)).toEqual([])
  })
})
