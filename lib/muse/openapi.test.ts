import { describe, expect, it } from 'vitest'
import { CAMPOS_DO_MUSE } from './lista-branca'
import { documentoOpenApi } from './openapi'

type Esquema = { properties?: object; items?: { properties: object } }
type Operacao = { security: unknown[]; responses: Record<string, { content?: { 'application/json': { schema: Esquema } } }> }
type Doc = { servers: { url: string }[]; paths: Record<string, { get?: Operacao; post?: Operacao }> }
const doc = documentoOpenApi('https://levia.exemplo') as unknown as Doc

describe('documentoOpenApi', () => {
  it('usa o endereço informado; só os dois pedidos de agenda são POST, o resto é leitura (GET)', () => {
    expect(doc.servers).toEqual([{ url: 'https://levia.exemplo' }])
    const posts = Object.entries(doc.paths).filter(([, c]) => 'post' in c).map(([k]) => k)
    expect(posts.sort()).toEqual(['/api/muse/agenda/pedidos', '/api/muse/agenda/pedidos-exclusao'])
    for (const [caminho, operacoes] of Object.entries(doc.paths)) expect(Object.keys(operacoes)).toEqual(posts.includes(caminho) ? ['post'] : ['get'])
  })
  it('cada rota exige a chave e promete exatamente os campos da lista branca', () => {
    for (const rota of ['contas-a-pagar', 'agenda', 'atencao', 'mes'] as const) {
      const caminho = doc.paths[`/api/muse/${rota}`]
      expect(caminho.get!.security).toEqual([{ chave: [] }])
      const esquema = caminho.get!.responses['200'].content!['application/json'].schema
      const campos = Object.keys((esquema.items ?? esquema).properties as object)
      expect(campos.sort()).toEqual([...CAMPOS_DO_MUSE[rota]].sort())
    }
  })
  it('as rotas de pedido exigem a chave e prometem os campos da lista branca do pedido', () => {
    for (const [caminho, metodo] of [['/api/muse/agenda/pedidos', 'post'], ['/api/muse/agenda/pedidos-exclusao', 'post'], ['/api/muse/agenda/pedidos/{id}', 'get'], ['/api/muse/agenda/criados-pelo-muse', 'get']] as const) {
      const op = doc.paths[caminho][metodo]!
      expect(op.security).toEqual([{ chave: [] }])
      const resposta = op.responses[metodo === 'post' ? '201' : '200'] ?? op.responses['200']
      const esquema = resposta.content!['application/json'].schema
      const campos = Object.keys((esquema.items ?? esquema).properties as object).sort()
      expect(campos).toEqual([...CAMPOS_DO_MUSE[caminho.endsWith('criados-pelo-muse') ? 'criados-pelo-muse' : 'pedido']].sort())
    }
  })
  it('tem estas rotas e nenhuma outra', () => {
    expect(Object.keys(doc.paths).sort()).toEqual([
      '/api/muse/agenda',
      '/api/muse/agenda/criados-pelo-muse',
      '/api/muse/agenda/pedidos',
      '/api/muse/agenda/pedidos-exclusao',
      '/api/muse/agenda/pedidos/{id}',
      '/api/muse/atencao',
      '/api/muse/contas-a-pagar',
      '/api/muse/mes',
    ])
  })
  it('descreve os erros de chave e limite', () => {
    for (const caminho of Object.values(doc.paths)) {
      const op = (caminho.get ?? caminho.post)!
      for (const codigo of ['401', '403', '429', '500']) expect(op.responses[codigo]).toBeDefined()
    }
  })
})
