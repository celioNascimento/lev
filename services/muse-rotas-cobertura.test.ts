import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Toda rota do Muse (menos o documento OpenAPI, que não tem dado) se protege sozinha pelo molde `responderMuse`:
// confere a chave, conta o pedido e responde sem cache. Uma rota nova que esqueça isso falha aqui.
function rotasDoMuse(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome)
    if (statSync(caminho).isDirectory()) return rotasDoMuse(caminho)
    return nome === 'route.ts' ? [caminho] : []
  })
}

const rotas = rotasDoMuse(join(process.cwd(), 'app/api/muse')).filter((r) => !r.includes(`${join('muse', 'openapi')}`))

describe('rotas do Muse', () => {
  it('há rotas para conferir', () => {
    expect(rotas.length).toBeGreaterThanOrEqual(10)
  })
  it.each(rotas.map((r) => [r.slice(r.indexOf('app/api/muse')), r]))('%s usa responderMuse e não lê cookie nem sessão', (_nome, arquivo) => {
    const codigo = readFileSync(arquivo, 'utf8')
    expect(codigo).toContain('responderMuse(')
    expect(codigo).not.toMatch(/cookies\(|obterUsuarioAtual|criarClienteDoEspaco|criarClienteDoServidor/)
  })
})
