import { describe, expect, it } from 'vitest'
import { enderecoSeguro, linhaVazia, normalizarEndereco, validarLinhaLink } from './links'

describe('normalizarEndereco', () => {
  it('aceita http e https como estão', () => {
    expect(normalizarEndereco('https://loja.com.br/piso-a')).toEqual({ ok: true, valor: 'https://loja.com.br/piso-a' })
    expect(normalizarEndereco(' http://loja.com/p ')).toEqual({ ok: true, valor: 'http://loja.com/p' })
  })
  it('sem esquema, assume https', () => {
    expect(normalizarEndereco('loja.com.br/piso')).toEqual({ ok: true, valor: 'https://loja.com.br/piso' })
    expect(normalizarEndereco('www.loja.com')).toEqual({ ok: true, valor: 'https://www.loja.com' })
  })
  it('recusa esquemas perigosos e textos que não são link', () => {
    for (const ruim of ['javascript:alert(1)', 'data:text/html,<b>x</b>', 'file:///etc/passwd', 'ftp://x.com/a', 'JAVASCRIPT:alert(1)']) {
      expect(normalizarEndereco(ruim).ok, ruim).toBe(false)
    }
    expect(normalizarEndereco('').ok).toBe(false)
    expect(normalizarEndereco('   ').ok).toBe(false)
    expect(normalizarEndereco('duas palavras.com').ok).toBe(false)
    expect(normalizarEndereco('semponto').ok).toBe(false)
    expect(normalizarEndereco(42).ok).toBe(false)
    expect(normalizarEndereco(`https://x.com/${'a'.repeat(500)}`).ok).toBe(false)
  })
})

describe('validarLinhaLink', () => {
  it('limpa o título, normaliza o endereço e lê o preço no formato brasileiro', () => {
    expect(validarLinhaLink({ titulo: '  Piso   A ', url: 'loja.com/piso-a', preco: '1.299,90' })).toEqual({ ok: true, valor: { titulo: 'Piso A', url: 'https://loja.com/piso-a', preco: 1299.9 } })
  })
  it('preço é opcional', () => {
    expect(validarLinhaLink({ titulo: 'Piso B', url: 'https://loja.com/b', preco: '  ' })).toEqual({ ok: true, valor: { titulo: 'Piso B', url: 'https://loja.com/b', preco: null } })
    expect(validarLinhaLink({ titulo: 'Piso B', url: 'https://loja.com/b' })).toMatchObject({ ok: true, valor: { preco: null } })
  })
  it('recusa título vazio ou longo, endereço ruim e preço zero ou negativo', () => {
    expect(validarLinhaLink({ titulo: ' ', url: 'https://loja.com/a' }).ok).toBe(false)
    expect(validarLinhaLink({ titulo: 'x'.repeat(81), url: 'https://loja.com/a' }).ok).toBe(false)
    expect(validarLinhaLink({ titulo: 'A', url: 'javascript:alert(1)' }).ok).toBe(false)
    expect(validarLinhaLink({ titulo: 'A', url: 'https://loja.com/a', preco: '0' }).ok).toBe(false)
    expect(validarLinhaLink({ titulo: 'A', url: 'https://loja.com/a', preco: '-5' }).ok).toBe(false)
  })
})

describe('auxiliares', () => {
  it('linhaVazia só é verdade quando os três campos estão em branco', () => {
    expect(linhaVazia({ titulo: ' ', url: '', preco: '' })).toBe(true)
    expect(linhaVazia({ titulo: '', url: 'x', preco: '' })).toBe(false)
  })
  it('enderecoSeguro só aceita http e https', () => {
    expect(enderecoSeguro('https://a.com/b')).toBe(true)
    expect(enderecoSeguro('javascript:alert(1)')).toBe(false)
  })
})
