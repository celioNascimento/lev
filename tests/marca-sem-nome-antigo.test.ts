import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// O app agora se chama Levia. Garante que nenhum texto das telas ficou com o nome antigo ("Lev" sozinho).
// Nomes internos (tokens lev-*, MenuLev, repositório) não contam: só a palavra solta "Lev".
function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome)
    if (statSync(caminho).isDirectory()) return arquivos(caminho)
    return /\.(ts|tsx)$/.test(nome) && !/\.test\.(ts|tsx)$/.test(nome) ? [caminho] : []
  })
}

describe('nome do app', () => {
  it('nenhum arquivo de código mostra "Lev" sozinho', () => {
    const achados = ['app', 'components', 'lib', 'services', 'hooks']
      .flatMap(arquivos)
      .filter((f) => /\bLev\b(?!-)/.test(readFileSync(f, 'utf8')))
    expect(achados).toEqual([])
  })
})
