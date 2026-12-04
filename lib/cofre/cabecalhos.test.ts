import { describe, expect, it } from 'vitest'
import { cabecalhosDoCofre } from './cabecalhos'

const valor = (producao: boolean, chave: string) => cabecalhosDoCofre(producao).find((h) => h.key === chave)?.value

describe('cabeçalhos do cofre', () => {
  it('em produção barra script e conexão de fora e deixa o WebAssembly do Argon2id rodar', () => {
    const csp = valor(true, 'Content-Security-Policy')!
    expect(csp).toContain("script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'")
    expect(csp).toContain("connect-src 'self'")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).not.toMatch(/https?:\/\//)
    expect(csp).not.toMatch(/'unsafe-eval'/)
  })

  it('em desenvolvimento não aplica o CSP (o recarregamento a quente precisa de eval), mas mantém o resto', () => {
    expect(valor(false, 'Content-Security-Policy')).toBeUndefined()
    expect(valor(false, 'Referrer-Policy')).toBe('no-referrer')
    expect(valor(false, 'X-Frame-Options')).toBe('DENY')
  })
})
