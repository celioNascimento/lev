import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

// Carrega o sw.js com um "self" falso, para conferir o que ele faz ao receber um push e ao tocar no aviso.
function carregar() {
  const ouvintes: Record<string, (e: unknown) => void> = {}
  const mostrar = vi.fn(async () => {})
  const abrir = vi.fn(async () => null)
  const navegar = vi.fn()
  const janela = { focus: vi.fn(), navigate: (u: string) => { navegar(u); return Promise.resolve({ focus: vi.fn() }) } }
  const clientes = { matchAll: vi.fn(async () => [] as unknown[]), openWindow: abrir }
  const self = { addEventListener: (t: string, f: (e: unknown) => void) => { ouvintes[t] = f }, registration: { showNotification: mostrar }, clients: clientes }
  new Function('self', readFileSync(join(__dirname, '..', 'public', 'sw.js'), 'utf8'))(self)
  return { ouvintes, mostrar, abrir, navegar, janela, clientes }
}

const push = (json: unknown) => {
  const espera: Promise<unknown>[] = []
  return { evento: { data: { json: () => json }, waitUntil: (p: Promise<unknown>) => espera.push(p) }, espera }
}

describe('public/sw.js (aviso no celular)', () => {
  it('mostra o aviso com título, texto e a tag que substitui o anterior', async () => {
    const s = carregar()
    const { evento, espera } = push({ titulo: 'Contas a pagar', corpo: 'Vence hoje: Luz', url: '/contas/pagar', tag: 'contas-a-pagar' })
    s.ouvintes.push(evento)
    await Promise.all(espera)
    expect(s.mostrar).toHaveBeenCalledWith('Contas a pagar', expect.objectContaining({ body: 'Vence hoje: Luz', tag: 'contas-a-pagar', data: { url: '/contas/pagar' } }))
  })

  it('push vazio ou quebrado ainda mostra um aviso (o navegador exige)', async () => {
    const s = carregar()
    const quebrado = { data: { json: () => { throw new Error('x') } }, waitUntil: vi.fn() }
    s.ouvintes.push(quebrado)
    expect(s.mostrar).toHaveBeenCalledWith('Contas a pagar', expect.objectContaining({ body: '' }))
    const vazio = { data: null, waitUntil: vi.fn() }
    s.ouvintes.push(vazio)
    expect(s.mostrar).toHaveBeenCalledTimes(2)
  })

  it('ao tocar, abre a aba Pagar numa janela nova se o Levia está fechado', async () => {
    const s = carregar()
    const espera: Promise<unknown>[] = []
    s.ouvintes.notificationclick({ notification: { close: vi.fn(), data: { url: '/contas/pagar' } }, waitUntil: (p: Promise<unknown>) => espera.push(p) })
    await Promise.all(espera)
    expect(s.abrir).toHaveBeenCalledWith('/contas/pagar')
  })

  it('ao tocar com o Levia aberto, leva essa janela para a aba Pagar', async () => {
    const s = carregar()
    s.clientes.matchAll.mockResolvedValue([s.janela])
    const espera: Promise<unknown>[] = []
    s.ouvintes.notificationclick({ notification: { close: vi.fn(), data: { url: '/contas/pagar' } }, waitUntil: (p: Promise<unknown>) => espera.push(p) })
    await Promise.all(espera)
    expect(s.navegar).toHaveBeenCalledWith('/contas/pagar')
    expect(s.abrir).not.toHaveBeenCalled()
  })

  it.each(['https://golpe.com', '//golpe.com', 'javascript:alert(1)', undefined, 5])('nunca abre endereço de fora do site (%s)', async (url) => {
    const s = carregar()
    const espera: Promise<unknown>[] = []
    s.ouvintes.notificationclick({ notification: { close: vi.fn(), data: { url } }, waitUntil: (p: Promise<unknown>) => espera.push(p) })
    await Promise.all(espera)
    expect(s.abrir).toHaveBeenCalledWith('/contas/pagar')
  })
})
