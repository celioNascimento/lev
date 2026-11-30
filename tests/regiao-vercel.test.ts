import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// O banco fica em São Paulo (sa-east-1). Com a função em outra região (o padrão da Vercel é Washington),
// cada consulta paga uma viagem longa de ida e volta e as telas de Contas ficam lentas.
describe('região da Vercel', () => {
  it('as funções rodam em São Paulo, perto do banco', () => {
    const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as { regions?: string[] }
    expect(config.regions).toEqual(['gru1'])
  })
})
