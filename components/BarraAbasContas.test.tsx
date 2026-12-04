import { beforeEach, describe, expect, it, vi } from 'vitest'

const alertasDeConferencia = vi.fn()
vi.mock('next/navigation', () => ({ unstable_rethrow: (e: unknown) => { if (e instanceof Error && e.message === 'NEXT_INTERNO') throw e } }))
vi.mock('@/lib/auth/sessao', () => ({ obterUsuarioAtual: async () => ({ id: 'u1' }) }))
vi.mock('@/lib/supabase/leitura', () => ({ criarClienteDoEspaco: async () => ({}) }))
vi.mock('@/services/conferencia', () => ({ alertasDeConferencia: (...a: unknown[]) => alertasDeConferencia(...a) }))
vi.mock('@/services/contas-a-pagar-repo', () => ({ listarContasAPagar: async () => [], listarPagamentosConta: async () => [] }))
vi.mock('@/services/financas-repo', () => ({ listarCartoes: async () => [], listarConfigCartoes: async () => [], listarFaturasMes: async () => [], listarFaturasPagas: async () => [] }))
vi.mock('@/services/personalizacao-repo', () => ({ listarConfigCartao: async () => null }))
vi.mock('@/components/BarraAbas', () => ({ BarraAbas: () => null }))

import { BarraAbasContas } from './BarraAbasContas'

const marcasDe = async () => ((await BarraAbasContas()) as { props: { marcas: string[] } }).props.marcas

describe('BarraAbasContas: ponto da Saúde', () => {
  beforeEach(() => { alertasDeConferencia.mockReset(); vi.spyOn(console, 'error').mockImplementation(() => {}) })

  it('marca a aba Saúde quando a Conferência acha algo', async () => {
    alertasDeConferencia.mockResolvedValue([{ chave: 'x' }])
    expect(await marcasDe()).toContain('/contas/saude')
  })
  it('sem alertas, a Saúde fica sem ponto', async () => {
    alertasDeConferencia.mockResolvedValue([])
    expect(await marcasDe()).not.toContain('/contas/saude')
  })
  it('se a conferência falhar, a barra aparece sem ponto (e sem derrubar as outras marcas)', async () => {
    alertasDeConferencia.mockRejectedValue(new Error('banco fora'))
    expect(await marcasDe()).toEqual([])
  })
})
