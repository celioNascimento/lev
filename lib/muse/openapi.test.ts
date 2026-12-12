import { describe, expect, it } from 'vitest'
import { CAMPOS_DO_MUSE } from './lista-branca'
import { documentoOpenApi } from './openapi'

type Doc = { servers: { url: string }[]; paths: Record<string, { get: { security: unknown[]; responses: Record<string, { content?: { 'application/json': { schema: { items: { properties: object } } } } }> } }> }
const doc = documentoOpenApi('https://levia.exemplo') as unknown as Doc

describe('documentoOpenApi', () => {
  it('usa o endereço informado e só tem rotas de leitura (GET)', () => {
    expect(doc.servers).toEqual([{ url: 'https://levia.exemplo' }])
    for (const caminho of Object.values(doc.paths)) expect(Object.keys(caminho)).toEqual(['get'])
  })
  it('cada rota exige a chave e promete exatamente os campos da lista branca', () => {
    for (const [rota, caminho] of [['contas-a-pagar', doc.paths['/api/muse/contas-a-pagar']], ['agenda', doc.paths['/api/muse/agenda']]] as const) {
      expect(caminho.get.security).toEqual([{ chave: [] }])
      const campos = Object.keys(caminho.get.responses['200'].content!['application/json'].schema.items.properties)
      expect(campos.sort()).toEqual([...CAMPOS_DO_MUSE[rota]].sort())
    }
  })
  it('descreve os erros de chave e limite', () => {
    for (const caminho of Object.values(doc.paths)) for (const codigo of ['401', '403', '429', '500']) expect(caminho.get.responses[codigo]).toBeDefined()
  })
})
