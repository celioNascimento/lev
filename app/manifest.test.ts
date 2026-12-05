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
})
