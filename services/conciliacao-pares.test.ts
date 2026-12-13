import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { TransacaoBruta } from '@/lib/financas/tipos'

const listarTransacoes = vi.fn()
vi.mock('@/services/financas-repo', () => ({ listarTransacoes: (...a: unknown[]) => listarTransacoes(...a) }))
vi.mock('@/lib/financas/periodo', async (original) => ({ ...(await original<typeof import('@/lib/financas/periodo')>()), mesDeHoje: () => '2026-12', diaDeHoje: () => '2026-12-12' }))

import { inicioBusca } from '@/lib/financas/periodo'
import type { ConciliacaoRepo, Ligacoes } from './conciliacao'
import { paresSuspeitosDaConferencia, parecidosParaNovoLancamento } from './conciliacao-pares'

const db = {} as SupabaseClient
const lanc = (id: string, extra: Partial<TransacaoBruta> = {}): TransacaoBruta =>
  ({ id, descricao: 'Padaria', valor: -42.5, tipo: 'DEBIT', data: '2026-12-10T15:00:00.000Z', contaTipo: 'BANK', contaId: 'c1', ...extra }) as TransacaoBruta

const repo = (lig: Ligacoes | Error): ConciliacaoRepo => ({
  casaDoManual: vi.fn(), parValido: vi.fn(), consolidar: vi.fn(), recusar: vi.fn(),
  ligacoes: vi.fn().mockImplementation(async () => { if (lig instanceof Error) throw lig; return lig }),
})
const vazio: Ligacoes = { recusados: [], bancoLigados: [], manuaisLigados: [] }
const manual = lanc('m1', { manual: true })
const banco = lanc('b1', { data: '2026-12-12T15:00:00.000Z' })

describe('paresSuspeitosDaConferencia', () => {
  beforeEach(() => listarTransacoes.mockReset())

  it('lê desde 3 meses antes do mês atual e acha o par à mão × banco', async () => {
    listarTransacoes.mockResolvedValue([manual, banco])
    const pares = await paresSuspeitosDaConferencia(db, repo(vazio))
    expect(listarTransacoes.mock.calls[0][1]).toBe(inicioBusca('2026-09'))
    expect(pares).toHaveLength(1)
    expect(pares[0].manual.id).toBe('m1')
    expect(pares[0].candidatos.map((c) => c.id)).toEqual(['b1'])
  })

  it('par recusado, banco já juntado e manual ligado a conta a pagar saem da lista', async () => {
    listarTransacoes.mockResolvedValue([manual, banco])
    expect(await paresSuspeitosDaConferencia(db, repo({ ...vazio, recusados: [{ manualId: 'm1', bancoId: 'b1' }] }))).toHaveLength(0)
    expect(await paresSuspeitosDaConferencia(db, repo({ ...vazio, bancoLigados: ['b1'] }))).toHaveLength(0)
    expect(await paresSuspeitosDaConferencia(db, repo({ ...vazio, manuaisLigados: ['m1'] }))).toHaveLength(0)
  })

  it('se as ligações falharem, a lista sai mesmo assim', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    listarTransacoes.mockResolvedValue([manual, banco])
    expect(await paresSuspeitosDaConferencia(db, repo(new Error('x')))).toHaveLength(1)
    spy.mockRestore()
  })

  it('sem lançamento à mão, não há par', async () => {
    listarTransacoes.mockResolvedValue([banco])
    expect(await paresSuspeitosDaConferencia(db, repo(vazio))).toEqual([])
  })
})

describe('parecidosParaNovoLancamento', () => {
  beforeEach(() => listarTransacoes.mockReset())
  const novo = { tipo: 'gasto', valor: '42,50', data: '2026-12-10', contaId: 'c1' }

  it('acha o do banco com o mesmo valor, até 5 dias, no mesmo sentido', async () => {
    listarTransacoes.mockResolvedValue([banco, lanc('b2', { valor: -10, data: '2026-12-11T15:00:00.000Z' }), lanc('b3', { valor: 42.5, tipo: 'CREDIT' })])
    const r = await parecidosParaNovoLancamento(db, repo(vazio), novo)
    expect(r.map((c) => c.id)).toEqual(['b1'])
    expect(r[0]).toMatchObject({ valor: 42.5, dias: 2, mesmaConta: true })
  })

  it('banco já ligado ou par recusado não entra; entrada inválida devolve vazio sem ler nada', async () => {
    listarTransacoes.mockResolvedValue([banco])
    expect(await parecidosParaNovoLancamento(db, repo({ ...vazio, bancoLigados: ['b1'] }), novo)).toEqual([])
    for (const ruim of [{ ...novo, valor: 'abc' }, { ...novo, tipo: 'x' }, { ...novo, data: '2099-01-01' }, { ...novo, data: 'ontem' }]) {
      listarTransacoes.mockClear()
      expect(await parecidosParaNovoLancamento(db, repo(vazio), ruim)).toEqual([])
      expect(listarTransacoes).not.toHaveBeenCalled()
    }
  })

  it('falha na leitura devolve vazio (nunca impede de lançar)', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    listarTransacoes.mockResolvedValue(null) // leitura que volta estragada: o aviso some, o lançamento segue
    expect(await parecidosParaNovoLancamento(db, repo(vazio), novo)).toEqual([])
    spy.mockRestore()
  })
})
