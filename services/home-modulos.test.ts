import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Compromisso } from '@/lib/quadro/agenda'

const contexto = vi.fn()
const agenda = vi.fn()
vi.mock('@/services/quadro-repo', () => ({
  contextoDoQuadro: (...a: unknown[]) => contexto(...a),
  listarAgenda: (...a: unknown[]) => agenda(...a),
  listarCompras: vi.fn(),
}))
vi.mock('@/services/cofre-contagem', () => ({ contarItensDoCofre: vi.fn() }))
vi.mock('@/services/veiculos-atencao', () => ({ atencaoPorVeiculo: vi.fn() }))
vi.mock('@/services/veiculos-repo', () => ({ listarVeiculos: vi.fn() }))

import { secoesDoProximoCompromissoDaHome } from './home-modulos'

const db = {} as SupabaseClient
const HOJE = '2026-12-16'
const comp = (o: Partial<Compromisso>): Compromisso => ({ id: 'x', titulo: 'x', dia: '2026-12-17', horaInicio: '10:00', horaFim: null, local: null, repete: 'nao', repeteAte: null, soAdultos: false, paraTodos: true, criadoPor: 'celio', ...o })
const textos = (secoes: Awaited<ReturnType<typeof secoesDoProximoCompromissoDaHome>>) => JSON.stringify(secoes)

beforeEach(() => {
  contexto.mockReset().mockResolvedValue({ casaId: 'casa', papel: 'adulto' })
  agenda.mockReset().mockResolvedValue({
    compromissos: [
      comp({ id: 'a', titulo: 'Dentista da Giselle', dia: '2026-12-17', soAdultos: true, paraTodos: false, paraQuem: 'giselle' }),
      comp({ id: 'b', titulo: 'Jantar da família', dia: '2026-12-18' }),
    ],
    convites: [],
  })
})

describe('secoesDoProximoCompromissoDaHome', () => {
  it('quem marcou para outro adulto não vê esse compromisso como "próximo": fica o da família', async () => {
    const t = textos(await secoesDoProximoCompromissoDaHome(db, HOJE, '08:00', 'celio'))
    expect(t).toContain('Jantar da família')
    expect(t).not.toContain('Dentista da Giselle')
  })
  it('a pessoa para quem é vê o dela normalmente', async () => {
    const t = textos(await secoesDoProximoCompromissoDaHome(db, HOJE, '08:00', 'giselle'))
    expect(t).toContain('Dentista da Giselle')
  })
  it('sem casa de família, nada', async () => {
    contexto.mockResolvedValue(null)
    expect(await secoesDoProximoCompromissoDaHome(db, HOJE, '08:00', 'celio')).toBeNull()
  })
})
