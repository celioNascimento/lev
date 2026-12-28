import { NextRequest, NextResponse } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

const atualizarSessao = vi.fn()
vi.mock('@/lib/supabase/proxy', () => ({ atualizarSessao: (...a: unknown[]) => atualizarSessao(...a) }))

import { proxy } from './proxy'

describe('proxy', () => {
  it('deixa a rota do cron passar sem olhar a sessão (ela se protege com CRON_SECRET)', async () => {
    const r = await proxy(new NextRequest('http://localhost/api/cron/sincronizar'))
    expect(r.status).toBe(200)
    expect(r.headers.get('location')).toBeNull()
    expect(atualizarSessao).not.toHaveBeenCalled()
  })

  it('sem login, uma tela comum continua indo para /entrar', async () => {
    atualizarSessao.mockResolvedValueOnce({
      resposta: NextResponse.next(),
      estado: { logado: false, nivel: null, temAparelho: false },
    })
    const r = await proxy(new NextRequest('http://localhost/'))
    expect(r.status).toBe(307)
    expect(new URL(r.headers.get('location') ?? '').pathname).toBe('/entrar')
  })

  it('sem login, outra rota de API também continua barrada', async () => {
    atualizarSessao.mockResolvedValueOnce({
      resposta: NextResponse.next(),
      estado: { logado: false, nivel: null, temAparelho: false },
    })
    const r = await proxy(new NextRequest('http://localhost/api/outra'))
    expect(r.status).toBe(307)
  })

  it('sem login, o pedido de conexão de um aplicativo leva o id para /entrar', async () => {
    atualizarSessao.mockResolvedValueOnce({
      resposta: NextResponse.next(),
      estado: { logado: false, nivel: null, temAparelho: false },
    })
    const r = await proxy(new NextRequest('http://localhost/oauth/consentimento?authorization_id=abc12345&outro=x'))
    const destino = new URL(r.headers.get('location') ?? '')
    expect(destino.pathname).toBe('/entrar')
    expect(destino.search).toBe('?autorizacao=abc12345')
  })

  it('só com a senha, o pedido de conexão leva o id para /verificar', async () => {
    atualizarSessao.mockResolvedValueOnce({
      resposta: NextResponse.next(),
      estado: { logado: true, nivel: 'aal1', temAparelho: true },
    })
    const r = await proxy(new NextRequest('http://localhost/oauth/consentimento?authorization_id=abc12345'))
    const destino = new URL(r.headers.get('location') ?? '')
    expect(destino.pathname).toBe('/verificar')
    expect(destino.search).toBe('?autorizacao=abc12345')
  })

  it('outras telas continuam sem levar busca nenhuma', async () => {
    atualizarSessao.mockResolvedValueOnce({
      resposta: NextResponse.next(),
      estado: { logado: false, nivel: null, temAparelho: false },
    })
    const r = await proxy(new NextRequest('http://localhost/contas?autorizacao=abc12345'))
    expect(new URL(r.headers.get('location') ?? '').search).toBe('')
  })
})
