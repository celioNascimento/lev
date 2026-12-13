import { afterEach, describe, expect, it, vi } from 'vitest'

const enviarAvisosDeContas = vi.fn()
vi.mock('@/services/push', () => ({ enviarAvisosDeContas: (...a: unknown[]) => enviarAvisosDeContas(...a) }))
vi.mock('@/lib/supabase/admin', () => ({ criarClienteAdmin: () => ({}) }))
const pedirWidgets = vi.fn()
vi.mock('@/services/widget-push', () => ({ pedirAtualizacaoDosWidgets: (...a: unknown[]) => pedirWidgets(...a) }))
vi.mock('@/services/push-repo', () => ({ criarAvisosRepo: () => ({}) }))
const montarExtras = vi.fn()
vi.mock('@/services/avisos-compromissos', () => ({ montarExtrasDoResumo: (...a: unknown[]) => montarExtras(...a) }))
vi.mock('@/services/avisos-compromissos-repo', () => ({ criarAvisosCompromissosRepo: () => ({}) }))

import { GET } from './route'

const pedido = (auth?: string) => new Request('http://localhost/api/cron/avisar-contas', { headers: auth ? { authorization: auth } : {} })
const configurar = () => {
  vi.stubEnv('CRON_SECRET', 'segredo-certo')
  vi.stubEnv('NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'chave-publica')
  vi.stubEnv('VAPID_PRIVATE_KEY', 'chave-privada-secreta')
  vi.stubEnv('VAPID_SUBJECT', 'mailto:eu@exemplo.com')
}

afterEach(() => {
  vi.unstubAllEnvs()
  enviarAvisosDeContas.mockReset()
  montarExtras.mockReset().mockResolvedValue({ itens: new Map(), contasDesligadas: new Set() })
  pedirWidgets.mockReset().mockResolvedValue({ enviados: 0, expirados: 0, falhas: 0 })
})

describe('GET /api/cron/avisar-contas', () => {
  it('sem CRON_SECRET configurado, recusa tudo (500)', async () => {
    vi.stubEnv('CRON_SECRET', '')
    expect((await GET(pedido('Bearer qualquer'))).status).toBe(500)
    expect(enviarAvisosDeContas).not.toHaveBeenCalled()
  })

  it('sem cabeçalho ou com segredo errado, devolve 401 e não envia nada', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo-certo')
    expect((await GET(pedido())).status).toBe(401)
    expect((await GET(pedido('Bearer errado'))).status).toBe(401)
    expect(enviarAvisosDeContas).not.toHaveBeenCalled()
  })

  it('com segredo certo mas sem as chaves do aviso, falha com 500 sem vazar nada', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo-certo')
    vi.stubEnv('NEXT_PUBLIC_VAPID_PUBLIC_KEY', '')
    vi.stubEnv('VAPID_PRIVATE_KEY', '')
    vi.stubEnv('VAPID_SUBJECT', '')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const r = await GET(pedido('Bearer segredo-certo'))
    expect(r.status).toBe(500)
    const corpo = JSON.stringify(await r.json())
    expect(corpo).not.toContain('segredo-certo')
    expect(corpo).not.toContain('VAPID_')
    expect(enviarAvisosDeContas).not.toHaveBeenCalled()
  })

  it('tudo certo: envia e devolve o relatório', async () => {
    configurar()
    enviarAvisosDeContas.mockResolvedValue({ itens: 2, pessoas: 1, enviados: 1, expiradas: 0, falhas: 0 })
    const r = await GET(pedido('Bearer segredo-certo'))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ ok: true, itens: 2, pessoas: 1, enviados: 1, expiradas: 0, falhas: 0 })
    expect(enviarAvisosDeContas.mock.calls[0][2]).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('depois do aviso, pede a releitura dos widgets; se o aviso falhar, não pede', async () => {
    configurar()
    enviarAvisosDeContas.mockResolvedValue({ itens: 0, pessoas: 0, enviados: 0, expiradas: 0, falhas: 0 })
    await GET(pedido('Bearer segredo-certo'))
    expect(pedirWidgets).toHaveBeenCalledTimes(1)
    pedirWidgets.mockClear()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    enviarAvisosDeContas.mockRejectedValue(new Error('falhou'))
    await GET(pedido('Bearer segredo-certo'))
    expect(pedirWidgets).not.toHaveBeenCalled()
  })

  it('erro no meio do envio vira 500 genérico, sem vazar a chave privada', async () => {
    configurar()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    enviarAvisosDeContas.mockRejectedValue(new Error('falhou'))
    const r = await GET(pedido('Bearer segredo-certo'))
    expect(r.status).toBe(500)
    expect(JSON.stringify(await r.json())).not.toContain('chave-privada-secreta')
  })

  it('passa os compromissos do dia para o mesmo aviso (resumo da manhã)', async () => {
    configurar()
    const extras = { itens: new Map([['gih', [{ titulo: 'Cinema', hora: '19:00' }]]]), contasDesligadas: new Set<string>() }
    montarExtras.mockResolvedValue(extras)
    enviarAvisosDeContas.mockResolvedValue({ itens: 0, pessoas: 1, enviados: 1, expiradas: 0, falhas: 0 })
    await GET(pedido('Bearer segredo-certo'))
    expect(enviarAvisosDeContas.mock.calls[0][3]).toBe(extras)
  })

  it('se ler os compromissos falhar, o aviso de contas sai como sempre', async () => {
    configurar()
    montarExtras.mockRejectedValue(new Error('banco fora'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    enviarAvisosDeContas.mockResolvedValue({ itens: 1, pessoas: 1, enviados: 1, expiradas: 0, falhas: 0 })
    const r = await GET(pedido('Bearer segredo-certo'))
    expect(r.status).toBe(200)
    expect(enviarAvisosDeContas.mock.calls[0][3]).toBeUndefined()
  })
})
