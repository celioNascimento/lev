import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { NOME_DO_APP } from '@/lib/marca'
import manifest from './manifest'

describe('manifesto do app', () => {
  it('usa o nome do app definido em um só lugar', () => {
    const m = manifest()
    expect(NOME_DO_APP).toBe('Levia')
    expect(m.name).toBe(NOME_DO_APP)
    expect(m.short_name).toBe(NOME_DO_APP)
  })

  it('aponta para os ícones que existem na pasta public', () => {
    const origens = (manifest().icons ?? []).map((i) => i.src)
    expect(origens).toEqual(['/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png'])
  })

  it('a abertura do app instalado é escura, na cor do fundo do tema escuro', () => {
    const css = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
    const fundoEscuro = /:root\.dark\s*{[^}]*--tema-fundo:\s*(#[0-9a-fA-F]{6})/.exec(css)?.[1]
    expect(fundoEscuro).toBeDefined()
    expect(manifest().background_color?.toLowerCase()).toBe(fundoEscuro!.toLowerCase())
  })

  it('os ícones "any" têm fundo transparente (RGBA), para não aparecer um quadrado branco na abertura escura', () => {
    for (const arquivo of ['icon-192.png', 'icon-512.png']) {
      const png = readFileSync(join(process.cwd(), 'public/icons', arquivo))
      // IHDR: o byte 25 do arquivo é o tipo de cor (6 = RGBA).
      expect(png[25]).toBe(6)
    }
  })
})
