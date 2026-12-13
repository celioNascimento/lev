import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { montarAnalise } from '@/lib/analises/analise'
import { PREFERENCIAS_PADRAO, type PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import { montarBalancoSemanal, type AvisosBalancoRepo } from './avisos-balanco'
import type { Envio } from './avisos-compromissos'

const analise = montarAnalise({ hoje: '2026-12-13', tetos: [], atual: [{ grupo: 'Mercado', sub: null, total: 720 }], anterior: [{ grupo: 'Mercado', sub: null, total: 600 }], contas: [], agenda: [], sobraDoMes: 300 })

function repo(o: { casas?: { casaId: string; adultos: string[] }[]; prefs?: Map<string, PreferenciasDeAviso>; jaEnviados?: Set<string>; falhaPara?: string } = {}) {
  const jaEnviados = o.jaEnviados ?? new Set<string>()
  const analises = vi.fn(async (_casa: string, userId: string) => {
    if (userId === o.falhaPara) throw new Error('leitura falhou')
    return analise
  })
  const reservar = vi.fn(async (envios: Envio[]) => {
    const novos = envios.filter((e) => !jaEnviados.has(`${e.userId}|${e.chave}`))
    for (const n of novos) jaEnviados.add(`${n.userId}|${n.chave}`)
    return novos
  })
  const r: AvisosBalancoRepo = { casas: async () => o.casas ?? [{ casaId: 'c1', adultos: ['a', 'b'] }], preferencias: async () => o.prefs ?? new Map(), analise: analises, reservar }
  return { r, analises, reservar }
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('montarBalancoSemanal', () => {
  it('um aviso por adulto da casa, cada um só para si', async () => {
    const { r } = repo()
    const res = await montarBalancoSemanal(r, '2026-12-13')
    expect(res.casas).toBe(1)
    expect(res.avisos.map((a) => a.userIds)).toEqual([['a'], ['b']])
    expect(res.avisos[0].aviso.titulo).toBe('Balanço da semana')
  })
  it('sem casa com aviso ligado não lê nada', async () => {
    const { r, analises } = repo({ casas: [] })
    expect(await montarBalancoSemanal(r, '2026-12-13')).toEqual({ avisos: [], casas: 0 })
    expect(analises).not.toHaveBeenCalled()
  })
  it('quem desligou o "Resumo da manhã" não recebe e nem é lido', async () => {
    const { r, analises } = repo({ prefs: new Map([['a', { ...PREFERENCIAS_PADRAO, resumo: false }]]) })
    const res = await montarBalancoSemanal(r, '2026-12-13')
    expect(res.avisos.map((a) => a.userIds)).toEqual([['b']])
    expect(analises).toHaveBeenCalledTimes(1)
  })
  it('"Mostrar valores" desligado tira o reais do texto só dessa pessoa', async () => {
    const { r } = repo({ prefs: new Map([['b', { ...PREFERENCIAS_PADRAO, valores: false }]]) })
    const res = await montarBalancoSemanal(r, '2026-12-13')
    expect(res.avisos[0].aviso.corpo).toMatch(/R\$/)
    expect(res.avisos[1].aviso.corpo).not.toMatch(/R\$/)
  })
  it('é um por pessoa e por domingo: repetir a chamada não repete o aviso', async () => {
    const jaEnviados = new Set<string>()
    const { r } = repo({ jaEnviados })
    expect((await montarBalancoSemanal(r, '2026-12-13')).avisos).toHaveLength(2)
    expect((await montarBalancoSemanal(r, '2026-12-13')).avisos).toHaveLength(0)
    expect((await montarBalancoSemanal(r, '2026-12-20')).avisos).toHaveLength(2)
  })
  it('leitura que falha para uma pessoa não derruba a outra nem marca como enviado', async () => {
    const jaEnviados = new Set<string>()
    const { r } = repo({ falhaPara: 'a', jaEnviados })
    const res = await montarBalancoSemanal(r, '2026-12-13')
    expect(res.avisos.map((a) => a.userIds)).toEqual([['b']])
    expect([...jaEnviados]).toEqual(['b|balanco:2026-12-13'])
  })
})

describe('agenda do cron', () => {
  it('a rota existe e roda aos domingos às 20h de Brasília (23h UTC)', () => {
    const cron = JSON.parse(readFileSync(join(process.cwd(), 'vercel.json'), 'utf8')).schedules['avisar-balanco-semanal']
    expect(cron).toEqual({ schedule: '0 23 * * 0', path: '/api/cron/avisar-balanco-semanal', requestMethod: 'GET' })
    expect(readFileSync(join(process.cwd(), 'app/api/cron/avisar-balanco-semanal/route.ts'), 'utf8')).toContain('recusarSeNaoForCron')
  })
})
