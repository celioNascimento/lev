import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Mesmo padrão tipográfico do PQF: fonte Geist, pesos 400/500/600, títulos em caixa normal e sem itálico.
// Este teste barra desvios. Veja a seção "Visual" do README.

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome)
    if (statSync(caminho).isDirectory()) return arquivos(caminho)
    return /\.(tsx|css)$/.test(nome) && !/\.test\./.test(nome) ? [caminho] : []
  })
}

const fontes = ['app', 'components'].flatMap((p) => arquivos(join(process.cwd(), p)))

describe('padrão visual', () => {
  it('há arquivos para conferir', () => {
    expect(fontes.length).toBeGreaterThan(10)
  })

  it.each([
    ['peso acima de semibold', /\bfont-(bold|extrabold|black)\b/],
    ['itálico', /\bitalic\b/],
    ['fonte com serifa', /\bfont-(serif|display)\b|--font-display/],
    ['título com letras coladas', /\btracking-(tighter|tightest)\b/],
  ])('nenhum uso de %s', (_nome, regra) => {
    const achados = fontes.filter((f) => regra.test(readFileSync(f, 'utf8')))
    expect(achados).toEqual([])
  })

  it('o layout carrega a Geist e o CSS não define outra fonte no body', () => {
    expect(readFileSync(join(process.cwd(), 'app/layout.tsx'), 'utf8')).toContain('GeistSans')
    const css = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
    expect(css).toMatch(/font-family:\s*var\(--font-geist-sans\)/)
  })

  it('as cores que mudam de tema usam os tokens (bg-lev-card, text-lev-destaque), não branco nem azul fixos', () => {
    const fixos = fontes.filter((f) => /\bbg-white\b(?!\/)|\btext-lev-azul\b/.test(readFileSync(f, 'utf8')))
    expect(fixos).toEqual([])
  })

  it('caixa alta só em rótulo pequeno (text-xs ou text-sm)', () => {
    const ruins = fontes.filter((f) => /\buppercase\b/.test(readFileSync(f, 'utf8')) && !/(text-xs|text-sm)[^"`]*\buppercase\b|\buppercase\b[^"`]*(text-xs|text-sm)/.test(readFileSync(f, 'utf8')))
    expect(ruins).toEqual([])
  })
})
