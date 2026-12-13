import { describe, expect, it } from 'vitest'
import type { PedidoDeAgenda } from '@/lib/muse/respostas'
import { listarCriadosPeloMuse, lerSituacaoDoPedido, proporContaAPagar, proporCriarCompromisso, proporExcluirCompromisso, type NovoPedido, type PedidosRepo } from './muse-pedidos'

const AGORA = new Date('2026-12-12T15:00:00Z')
const HOJE = '2026-12-12'
const CTX = { chaveId: 'k1', userId: 'celio', casaId: 'casa' }
const ID_MUSE = '11111111-1111-4111-8111-111111111111'
const ID_APP = '22222222-2222-4222-8222-222222222222'
const ID_PEDIDO = '33333333-3333-4333-8333-333333333333'

function repoFalso(o: { pendentes?: PedidoDeAgenda[]; naHora?: number; compromissos?: Record<string, { origem: string | null; titulo?: string | null }>; pedidos?: PedidoDeAgenda[] } = {}) {
  const criados: NovoPedido[] = []
  const repo: PedidosRepo = {
    pendentesDaChave: async () => o.pendentes ?? [],
    contarDesde: async () => o.naHora ?? 0,
    criar: async (d) => {
      criados.push(d)
      return { id: 'novo', acao: d.acao, titulo: d.conta?.nome ?? d.dados?.titulo ?? null, dia: d.conta?.vencimento ?? d.dados?.dia ?? null, horaInicio: d.dados?.horaInicio ?? null, horaFim: d.dados?.horaFim ?? null, local: d.dados?.local ?? null, compromissoId: d.compromissoId, valor: d.conta?.valor ?? null, grupo: d.conta?.grupo ?? null, sub: d.conta?.sub ?? null, expiraEm: d.expiraEm, decisao: null }
    },
    porId: async (chaveId, id) => (chaveId === 'k1' ? (o.pedidos ?? []).find((p) => p.id === id) ?? null : null),
    compromissosDoMuse: async () => [{ id: ID_MUSE, titulo: 'Dentista', dia: '2026-12-20', horaInicio: '09:00' }],
    compromissoDaCasa: async (_c, id) => o.compromissos?.[id] ?? null,
    categoriasDaCasa: async () => ({ grupos: ['Lazer', 'Moradia', 'Saúde'], regras: [{ grupo: 'Lazer', sub: 'Cinema' }] }),
  }
  return { repo, criados }
}

const pendente = (p: Partial<PedidoDeAgenda> = {}): PedidoDeAgenda => ({ id: ID_PEDIDO, acao: 'criar', titulo: 'Dentista', dia: '2026-12-20', horaInicio: '09:00', horaFim: null, local: null, compromissoId: null, valor: null, grupo: null, sub: null, expiraEm: '2026-12-13T15:00:00.000Z', decisao: null, ...p })

describe('proporCriarCompromisso', () => {
  it('cria o pedido pendente com a chave, a pessoa e a casa da chave, validade de 24 h, e responde só o que a lista branca deixa', async () => {
    const { repo, criados } = repoFalso()
    const r = await proporCriarCompromisso(repo, CTX, { titulo: 'Dentista', dia: '2026-12-20', horaInicio: '09:00' }, HOJE, AGORA)
    expect(r).toMatchObject({ ok: true, criado: true })
    expect(criados).toHaveLength(1)
    expect(criados[0]).toMatchObject({ chaveId: 'k1', userId: 'celio', casaId: 'casa', acao: 'criar', compromissoId: null, expiraEm: '2026-12-13T15:00:00.000Z' })
    if (r.ok) {
      expect(r.pedido.situacao).toBe('pendente')
      expect(Object.keys(r.pedido).sort()).toEqual(['acao', 'compromissoId', 'dia', 'expiraEm', 'grupo', 'horaFim', 'horaInicio', 'id', 'local', 'situacao', 'sub', 'titulo', 'valor'])
    }
  })
  it('pedido inválido (dia passado, campo a mais) = 400 com detalhe e nada criado', async () => {
    const { repo, criados } = repoFalso()
    for (const corpo of [{ titulo: 'x', dia: '2026-12-01' }, { titulo: 'x', dia: '2026-12-20', casaId: 'outra' }, null, 'texto']) {
      const r = await proporCriarCompromisso(repo, CTX, corpo, HOJE, AGORA)
      expect(r).toMatchObject({ ok: false, status: 400, erro: 'pedido-invalido' })
    }
    expect(criados).toHaveLength(0)
  })
  it('pedido igual a um pendente = devolve o existente (200) e não cria outro', async () => {
    const { repo, criados } = repoFalso({ pendentes: [pendente()] })
    const r = await proporCriarCompromisso(repo, CTX, { titulo: 'Dentista', dia: '2026-12-20', horaInicio: '09:00' }, HOJE, AGORA)
    expect(r).toMatchObject({ ok: true, criado: false })
    if (r.ok) expect(r.pedido.id).toBe(ID_PEDIDO)
    expect(criados).toHaveLength(0)
  })
  it('pedido igual vale mesmo com o limite cheio; pedido novo com o limite cheio = 429', async () => {
    const cheios = Array.from({ length: 5 }, (_, i) => pendente({ id: `p${i}`, titulo: `Outro ${i}` }))
    const { repo, criados } = repoFalso({ pendentes: [pendente(), ...cheios.slice(1)] })
    const igual = await proporCriarCompromisso(repo, CTX, { titulo: 'Dentista', dia: '2026-12-20', horaInicio: '09:00' }, HOJE, AGORA)
    expect(igual).toMatchObject({ ok: true, criado: false })
    const novo = await proporCriarCompromisso(repo, CTX, { titulo: 'Novo', dia: '2026-12-21' }, HOJE, AGORA)
    expect(novo).toMatchObject({ ok: false, status: 429, erro: 'limite-de-pedidos' })
    expect(criados).toHaveLength(0)
  })
  it('pedidos demais na última hora = 429', async () => {
    const { repo } = repoFalso({ naHora: 10 })
    expect(await proporCriarCompromisso(repo, CTX, { titulo: 'Novo', dia: '2026-12-21' }, HOJE, AGORA)).toMatchObject({ ok: false, status: 429, erro: 'limite-de-pedidos' })
  })
})

describe('proporExcluirCompromisso', () => {
  const compromissos = { [ID_MUSE]: { origem: 'muse' }, [ID_APP]: { origem: null } }
  it('compromisso criado pelo Muse: cria o pedido de exclusão', async () => {
    const { repo, criados } = repoFalso({ compromissos })
    const r = await proporExcluirCompromisso(repo, CTX, { compromissoId: ID_MUSE }, AGORA)
    expect(r).toMatchObject({ ok: true, criado: true })
    expect(criados[0]).toMatchObject({ acao: 'excluir', compromissoId: ID_MUSE, dados: null })
  })
  it('compromisso criado no app, de outra casa ou inexistente = 404 igual para os três, nada criado', async () => {
    const { repo, criados } = repoFalso({ compromissos })
    for (const id of [ID_APP, '44444444-4444-4444-8444-444444444444']) expect(await proporExcluirCompromisso(repo, CTX, { compromissoId: id }, AGORA)).toEqual({ ok: false, status: 404, erro: 'nao-encontrado' })
    expect(criados).toHaveLength(0)
  })
  it('id inválido ou campo a mais = 400', async () => {
    const { repo } = repoFalso({ compromissos })
    expect(await proporExcluirCompromisso(repo, CTX, { compromissoId: 'x' }, AGORA)).toMatchObject({ ok: false, status: 400 })
    expect(await proporExcluirCompromisso(repo, CTX, { compromissoId: ID_MUSE, casaId: 'o' }, AGORA)).toMatchObject({ ok: false, status: 400 })
  })
  it('pedido de exclusão igual a um pendente = devolve o existente', async () => {
    const { repo, criados } = repoFalso({ compromissos, pendentes: [pendente({ acao: 'excluir', titulo: null, dia: null, horaInicio: null, compromissoId: ID_MUSE })] })
    expect(await proporExcluirCompromisso(repo, CTX, { compromissoId: ID_MUSE }, AGORA)).toMatchObject({ ok: true, criado: false })
    expect(criados).toHaveLength(0)
  })
})

describe('lerSituacaoDoPedido e listarCriadosPeloMuse', () => {
  it('mostra pendente, confirmado, recusado e expirado', async () => {
    const pedidos = [pendente(), pendente({ id: 'a1111111-1111-4111-8111-111111111111', decisao: 'confirmado' }), pendente({ id: 'b1111111-1111-4111-8111-111111111111', decisao: 'recusado' }), pendente({ id: 'c1111111-1111-4111-8111-111111111111', expiraEm: '2026-12-12T14:00:00.000Z' })]
    const { repo } = repoFalso({ pedidos })
    const situacoes = []
    for (const p of pedidos) {
      const r = await lerSituacaoDoPedido(repo, CTX, p.id, AGORA)
      situacoes.push(r.ok ? r.pedido.situacao : r.erro)
    }
    expect(situacoes).toEqual(['pendente', 'confirmado', 'recusado', 'expirado'])
  })
  it('pedido de outra chave, inexistente ou id que não é uuid = 404', async () => {
    const { repo } = repoFalso({ pedidos: [pendente()] })
    expect(await lerSituacaoDoPedido(repo, { ...CTX, chaveId: 'outra' }, ID_PEDIDO, AGORA)).toEqual({ ok: false, status: 404, erro: 'nao-encontrado' })
    expect(await lerSituacaoDoPedido(repo, CTX, '44444444-4444-4444-8444-444444444444', AGORA)).toMatchObject({ ok: false, status: 404 })
    expect(await lerSituacaoDoPedido(repo, CTX, "x'; drop table", AGORA)).toMatchObject({ ok: false, status: 404 })
  })
  it('lista os criados pelo Muse só com id, título, dia e hora', async () => {
    const { repo } = repoFalso()
    expect(await listarCriadosPeloMuse(repo, CTX, HOJE)).toEqual([{ id: ID_MUSE, titulo: 'Dentista', dia: '2026-12-20', horaInicio: '09:00' }])
  })
})

describe('proporContaAPagar', () => {
  const corpo = { nome: 'Ingresso cinema', valor: 80, vencimento: '2026-12-18', grupo: 'lazer', sub: 'cinema' }
  it('cria o pedido pendente com a chave, a pessoa e a casa da chave, nomes oficiais e validade de 24 h', async () => {
    const { repo, criados } = repoFalso()
    const r = await proporContaAPagar(repo, CTX, corpo, HOJE, AGORA)
    expect(r).toMatchObject({ ok: true, criado: true })
    expect(criados).toHaveLength(1)
    expect(criados[0]).toMatchObject({ chaveId: 'k1', userId: 'celio', casaId: 'casa', acao: 'conta', dados: null, compromissoId: null, expiraEm: '2026-12-13T15:00:00.000Z' })
    expect(criados[0].conta).toEqual({ nome: 'Ingresso cinema', valor: 80, vencimento: '2026-12-18', grupo: 'Lazer', sub: 'Cinema' })
    if (r.ok) {
      expect(r.pedido).toMatchObject({ acao: 'conta', situacao: 'pendente', titulo: 'Ingresso cinema', dia: '2026-12-18', valor: 80, grupo: 'Lazer', sub: 'Cinema' })
      expect(Object.keys(r.pedido).sort()).toEqual(['acao', 'compromissoId', 'dia', 'expiraEm', 'grupo', 'horaFim', 'horaInicio', 'id', 'local', 'situacao', 'sub', 'titulo', 'valor'])
    }
  })
  it('a casa, a pessoa e a chave do corpo nunca valem (campo a mais = 400, nada criado)', async () => {
    const { repo, criados } = repoFalso()
    const r = await proporContaAPagar(repo, CTX, { ...corpo, casaId: 'outra' }, HOJE, AGORA)
    expect(r).toMatchObject({ ok: false, status: 400, erro: 'pedido-invalido' })
    expect(criados).toHaveLength(0)
  })
  it('vencimento passado, valor em texto, categoria desconhecida e sub desconhecida = 400 com detalhe fixo e nada criado', async () => {
    const { repo, criados } = repoFalso()
    for (const c of [{ ...corpo, vencimento: '2026-12-01' }, { ...corpo, valor: '80' }, { ...corpo, grupo: 'Viagem' }, { ...corpo, sub: 'Teatro' }, null]) {
      const r = await proporContaAPagar(repo, CTX, c, HOJE, AGORA)
      expect(r).toMatchObject({ ok: false, status: 400, erro: 'pedido-invalido' })
    }
    expect(criados).toHaveLength(0)
  })
  it('pedido igual já pendente devolve o existente (200) em vez de criar outro', async () => {
    const existente = pendente({ acao: 'conta', titulo: 'Ingresso cinema', dia: '2026-12-18', horaInicio: null, valor: 80, grupo: 'Lazer', sub: 'Cinema' })
    const { repo, criados } = repoFalso({ pendentes: [existente] })
    const r = await proporContaAPagar(repo, CTX, corpo, HOJE, AGORA)
    expect(r).toMatchObject({ ok: true, criado: false })
    expect(criados).toHaveLength(0)
  })
  it('conta no limite de 5 pendentes ou 10 por hora (compartilhado com os compromissos) = 429', async () => {
    const cinco = Array.from({ length: 5 }, (_, i) => pendente({ id: `p${i}`, titulo: `Outro ${i}` }))
    expect(await proporContaAPagar(repoFalso({ pendentes: cinco }).repo, CTX, corpo, HOJE, AGORA)).toMatchObject({ ok: false, status: 429, erro: 'limite-de-pedidos' })
    expect(await proporContaAPagar(repoFalso({ naHora: 10 }).repo, CTX, corpo, HOJE, AGORA)).toMatchObject({ ok: false, status: 429, erro: 'limite-de-pedidos' })
  })
  it('lê as categorias da casa da chave, nunca de outra', async () => {
    const { repo } = repoFalso()
    const vistas: string[] = []
    const original = repo.categoriasDaCasa
    repo.categoriasDaCasa = async (casaId) => {
      vistas.push(casaId)
      return original(casaId)
    }
    await proporContaAPagar(repo, CTX, corpo, HOJE, AGORA)
    expect(vistas).toEqual(['casa'])
  })
})

describe('aviso ao nascer o pedido (aoCriar)', () => {
  it('chama uma vez com o pedido novo (criar, conta e excluir) e nunca com o pedido igual que já estava pendente', async () => {
    const { repo } = repoFalso({ compromissos: { [ID_MUSE]: { origem: 'muse', titulo: 'Dentista' } } })
    const vistos: PedidoDeAgenda[] = []
    const aoCriar = (p: PedidoDeAgenda) => void vistos.push(p)
    await proporCriarCompromisso(repo, CTX, { titulo: 'Dentista', dia: '2026-12-20', horaInicio: '09:00' }, HOJE, AGORA, aoCriar)
    await proporContaAPagar(repo, CTX, { nome: 'Cinema', valor: 50, vencimento: '2026-12-20', grupo: 'Lazer' }, HOJE, AGORA, aoCriar)
    await proporExcluirCompromisso(repo, CTX, { compromissoId: ID_MUSE }, AGORA, aoCriar)
    expect(vistos.map((p) => p.acao)).toEqual(['criar', 'conta', 'excluir'])
    // Excluir leva o título do compromisso só para o aviso (o pedido do banco não o guarda).
    expect(vistos[2].titulo).toBe('Dentista')

    const igual = repoFalso({ pendentes: [pendente()] })
    const nenhum: PedidoDeAgenda[] = []
    const r = await proporCriarCompromisso(igual.repo, CTX, { titulo: 'Dentista', dia: '2026-12-20', horaInicio: '09:00' }, HOJE, AGORA, (p) => void nenhum.push(p))
    expect(r).toMatchObject({ ok: true, criado: false })
    expect(nenhum).toHaveLength(0)
  })
  it('pedido inválido, limite cheio ou compromisso que não é do Muse não avisam', async () => {
    const cheios = Array.from({ length: 5 }, (_, i) => pendente({ id: `p${i}`, titulo: `Outro ${i}` }))
    const { repo } = repoFalso({ pendentes: cheios, compromissos: { [ID_APP]: { origem: null, titulo: 'Do app' } } })
    const vistos: PedidoDeAgenda[] = []
    const aoCriar = (p: PedidoDeAgenda) => void vistos.push(p)
    await proporCriarCompromisso(repo, CTX, { titulo: 'x', dia: '2026-12-01' }, HOJE, AGORA, aoCriar)
    await proporCriarCompromisso(repo, CTX, { titulo: 'Novo', dia: '2026-12-21' }, HOJE, AGORA, aoCriar)
    await proporExcluirCompromisso(repo, CTX, { compromissoId: ID_APP }, AGORA, aoCriar)
    expect(vistos).toHaveLength(0)
  })
  it('se o aviso quebrar, o pedido continua criado e a resposta não muda', async () => {
    const { repo, criados } = repoFalso()
    const r = await proporCriarCompromisso(repo, CTX, { titulo: 'Dentista', dia: '2026-12-20' }, HOJE, AGORA, () => { throw new Error('boom') })
    expect(r).toMatchObject({ ok: true, criado: true })
    expect(criados).toHaveLength(1)
  })
})
