import { describe, expect, it } from 'vitest'
import { CAMPOS_DO_MUSE } from './lista-branca'
import { documentoOpenApi } from './openapi'

type Esquema = { properties?: object; items?: { properties: object } }
type Operacao = { security: unknown[]; responses: Record<string, { content?: { 'application/json': { schema: Esquema } } }> }
type Doc = { servers: { url: string }[]; paths: Record<string, { get?: Operacao; post?: Operacao }> }
const doc = documentoOpenApi('https://levia.exemplo') as unknown as Doc

describe('documentoOpenApi', () => {
  it('usa o endereço informado; só os nove pedidos (compromisso, exclusão, conta, gasto, plano, km, abastecimento, serviço e vencimento), a leitura devolvida ao Levia e a marca de aviso entregue são POST, o resto é leitura (GET)', () => {
    expect(doc.servers).toEqual([{ url: 'https://levia.exemplo' }])
    const posts = Object.entries(doc.paths).filter(([, c]) => 'post' in c).map(([k]) => k)
    expect(posts.sort()).toEqual(['/api/muse/agenda/pedidos', '/api/muse/agenda/pedidos-abastecimento', '/api/muse/agenda/pedidos-conta', '/api/muse/agenda/pedidos-exclusao', '/api/muse/agenda/pedidos-gasto', '/api/muse/agenda/pedidos-km', '/api/muse/agenda/pedidos-plano', '/api/muse/agenda/pedidos-servico', '/api/muse/agenda/pedidos-vencimento', '/api/muse/analise/leitura', '/api/muse/avisos/{id}/entregue'])
    for (const [caminho, operacoes] of Object.entries(doc.paths)) expect(Object.keys(operacoes)).toEqual(posts.includes(caminho) ? ['post'] : ['get'])
  })
  it('cada rota exige a chave e promete exatamente os campos da lista branca', () => {
    for (const rota of ['contas-a-pagar', 'agenda', 'atencao', 'mes', 'orcamentos', 'gastos-por-categoria', 'previsao', 'datas'] as const) {
      const caminho = doc.paths[`/api/muse/${rota}`]
      expect(caminho.get!.security).toEqual([{ chave: [] }])
      const esquema = caminho.get!.responses['200'].content!['application/json'].schema
      const campos = Object.keys((esquema.items ?? esquema).properties as object)
      expect(campos.sort()).toEqual([...CAMPOS_DO_MUSE[rota]].sort())
    }
  })
  it('a saúde exige a chave e promete os campos da lista branca, com a lista de orçamentos em alerta', () => {
    const op = doc.paths['/api/muse/saude'].get!
    expect(op.security).toEqual([{ chave: [] }])
    const esquema = op.responses['200'].content!['application/json'].schema as unknown as { properties: Record<string, { items?: { properties: object } }> }
    expect(Object.keys(esquema.properties).sort()).toEqual([...CAMPOS_DO_MUSE.saude, 'orcamentosEmAlerta'].sort())
    expect(Object.keys(esquema.properties.orcamentosEmAlerta.items!.properties).sort()).toEqual([...CAMPOS_DO_MUSE['saude-orcamentos']].sort())
  })
  it('os veículos exigem a chave e prometem os campos da lista branca, com vencimentos e manutenção por veículo', () => {
    const op = doc.paths['/api/muse/veiculos'].get!
    expect(op.security).toEqual([{ chave: [] }])
    const item = (op.responses['200'].content!['application/json'].schema as unknown as { items: { properties: Record<string, { items?: { properties: object } }> } }).items
    expect(Object.keys(item.properties).sort()).toEqual([...CAMPOS_DO_MUSE.veiculos, 'vencimentos', 'manutencao'].sort())
    expect(Object.keys(item.properties.vencimentos.items!.properties).sort()).toEqual([...CAMPOS_DO_MUSE['veiculos-vencimentos']].sort())
    expect(Object.keys(item.properties.manutencao.items!.properties).sort()).toEqual([...CAMPOS_DO_MUSE['veiculos-manutencao']].sort())
  })
  it('o impacto exige a chave e promete os campos da lista branca; categoria e valor são obrigatórios', () => {
    const op = doc.paths['/api/muse/orcamentos/impacto'].get as unknown as Operacao & { parameters: { name: string; required: boolean }[] }
    expect(op.security).toEqual([{ chave: [] }])
    expect(Object.keys(op.responses['200'].content!['application/json'].schema.properties as object).sort()).toEqual([...CAMPOS_DO_MUSE.impacto].sort())
    expect(op.parameters.filter((p) => p.required).map((p) => p.name).sort()).toEqual(['categoria', 'valor'])
  })
  it('as rotas de pedido exigem a chave e prometem os campos da lista branca do pedido', () => {
    for (const [caminho, metodo] of [['/api/muse/agenda/pedidos', 'post'], ['/api/muse/agenda/pedidos-exclusao', 'post'], ['/api/muse/agenda/pedidos-conta', 'post'], ['/api/muse/agenda/pedidos-gasto', 'post'], ['/api/muse/agenda/pedidos-plano', 'post'], ['/api/muse/agenda/pedidos-km', 'post'], ['/api/muse/agenda/pedidos-abastecimento', 'post'], ['/api/muse/agenda/pedidos-servico', 'post'], ['/api/muse/agenda/pedidos-vencimento', 'post'], ['/api/muse/agenda/pedidos/{id}', 'get'], ['/api/muse/agenda/criados-pelo-muse', 'get']] as const) {
      const op = doc.paths[caminho][metodo]!
      expect(op.security).toEqual([{ chave: [] }])
      const resposta = op.responses[metodo === 'post' ? '201' : '200'] ?? op.responses['200']
      const esquema = resposta.content!['application/json'].schema
      const campos = Object.keys((esquema.items ?? esquema).properties as object).sort()
      expect(campos).toEqual([...CAMPOS_DO_MUSE[caminho.endsWith('criados-pelo-muse') ? 'criados-pelo-muse' : 'pedido']].sort())
    }
  })
  it('o pedido de conta exige nome, valor, vencimento e grupo, e não aceita campo a mais', () => {
    const op = doc.paths['/api/muse/agenda/pedidos-conta'].post as unknown as { requestBody: { content: { 'application/json': { schema: { required: string[]; additionalProperties: boolean; properties: Record<string, unknown> } } } } }
    const corpo = op.requestBody.content['application/json'].schema
    expect(corpo.required.sort()).toEqual(['grupo', 'nome', 'valor', 'vencimento'])
    expect(corpo.additionalProperties).toBe(false)
    expect(Object.keys(corpo.properties).sort()).toEqual(['grupo', 'nome', 'sub', 'valor', 'vencimento'])
  })
  it('o pedido de gasto exige descrição e valor, e não aceita campo a mais', () => {
    const op = doc.paths['/api/muse/agenda/pedidos-gasto'].post as unknown as { requestBody: { content: { 'application/json': { schema: { required: string[]; additionalProperties: boolean; properties: Record<string, unknown> } } } } }
    const corpo = op.requestBody.content['application/json'].schema
    expect(corpo.required.sort()).toEqual(['descricao', 'valor'])
    expect(corpo.additionalProperties).toBe(false)
    expect(Object.keys(corpo.properties).sort()).toEqual(['data', 'descricao', 'grupo', 'nota', 'sub', 'valor'])
  })
  it('os quatro pedidos de veículo identificam o veículo só pelo apelido e não aceitam campo a mais', () => {
    type Op = { requestBody: { content: { 'application/json': { schema: { required: string[]; additionalProperties: boolean; properties: Record<string, unknown> } } } } }
    const corpoDe = (caminho: string) => (doc.paths[caminho].post as unknown as Op).requestBody.content['application/json'].schema
    const esperado: Record<string, { required: string[]; props: string[] }> = {
      '/api/muse/agenda/pedidos-km': { required: ['apelido', 'km'], props: ['apelido', 'km'] },
      '/api/muse/agenda/pedidos-abastecimento': { required: ['apelido', 'km', 'quantidade', 'tanqueCheio'], props: ['apelido', 'data', 'km', 'quantidade', 'tanqueCheio', 'valor'] },
      '/api/muse/agenda/pedidos-servico': { required: ['apelido', 'itens', 'km'], props: ['apelido', 'data', 'itens', 'km', 'valor'] },
      '/api/muse/agenda/pedidos-vencimento': { required: ['apelido', 'novaData', 'tipo'], props: ['apelido', 'nome', 'novaData', 'tipo', 'valor'] },
    }
    for (const [caminho, e] of Object.entries(esperado)) {
      const corpo = corpoDe(caminho)
      expect(corpo.additionalProperties).toBe(false)
      expect([...corpo.required].sort()).toEqual(e.required)
      expect(Object.keys(corpo.properties).sort()).toEqual(e.props)
      // Nunca o id, a placa, a marca nem o modelo do veículo.
      for (const proibido of ['veiculoId', 'id', 'placa', 'marca', 'modelo', 'casaId']) expect(Object.keys(corpo.properties)).not.toContain(proibido)
    }
  })
  it('os avisos exigem a chave e prometem os campos da lista branca; marcar como entregue exige o id', () => {
    const op = doc.paths['/api/muse/avisos'].get!
    expect(op.security).toEqual([{ chave: [] }])
    const esquema = op.responses['200'].content!['application/json'].schema
    expect(Object.keys((esquema.items ?? esquema).properties as object).sort()).toEqual([...CAMPOS_DO_MUSE.avisos].sort())
    const post = doc.paths['/api/muse/avisos/{id}/entregue'].post as unknown as Operacao & { parameters: { name: string; required: boolean }[] }
    expect(post.security).toEqual([{ chave: [] }])
    expect(post.parameters).toEqual([expect.objectContaining({ name: 'id', required: true })])
    expect(post.responses['404']).toBeDefined()
  })
  it('tem estas rotas e nenhuma outra', () => {
    expect(Object.keys(doc.paths).sort()).toEqual([
      '/api/muse/agenda',
      '/api/muse/agenda/criados-pelo-muse',
      '/api/muse/agenda/pedidos',
      '/api/muse/agenda/pedidos-abastecimento',
      '/api/muse/agenda/pedidos-conta',
      '/api/muse/agenda/pedidos-exclusao',
      '/api/muse/agenda/pedidos-gasto',
      '/api/muse/agenda/pedidos-km',
      '/api/muse/agenda/pedidos-plano',
      '/api/muse/agenda/pedidos-servico',
      '/api/muse/agenda/pedidos-vencimento',
      '/api/muse/agenda/pedidos/{id}',
      '/api/muse/analise',
      '/api/muse/analise/leitura',
      '/api/muse/atencao',
      '/api/muse/avisos',
      '/api/muse/avisos/{id}/entregue',
      '/api/muse/contas-a-pagar',
      '/api/muse/datas',
      '/api/muse/gastos-por-categoria',
      '/api/muse/mes',
      '/api/muse/orcamentos',
      '/api/muse/orcamentos/impacto',
      '/api/muse/previsao',
      '/api/muse/saude',
      '/api/muse/veiculos',
    ])
  })
  it('descreve os erros de chave e limite', () => {
    for (const caminho of Object.values(doc.paths)) {
      const op = (caminho.get ?? caminho.post)!
      for (const codigo of ['401', '403', '429', '500']) expect(op.responses[codigo]).toBeDefined()
    }
  })
})
