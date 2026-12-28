import { describe, expect, it } from 'vitest'
import type { PedidoDeAgenda } from '@/lib/muse/respostas'
import type { ContaAPagar } from '@/lib/financas/contas-a-pagar'
import type { RegistroKm } from '@/lib/veiculos/km'
import type { ItemDoPlano, VencimentoDoVeiculo } from '@/lib/muse/veiculo-pedidos'
import { listarCriadosPeloMuse, lerSituacaoDoPedido, proporAbastecimento, proporContaAPagar, proporCriarCompromisso, proporGasto, proporKm, proporPlano, proporExcluirCompromisso, proporServico, proporValorDaConta, proporVencimento, type NovoPedido, type PedidosRepo, type VeiculoDoPedido } from './muse-pedidos'

const AGORA = new Date('2026-12-12T15:00:00Z')
const HOJE = '2026-12-12'
const CTX = { chaveId: 'k1', userId: 'celio', casaId: 'casa' }
const ID_MUSE = '11111111-1111-4111-8111-111111111111'
const ID_APP = '22222222-2222-4222-8222-222222222222'
const ID_PEDIDO = '33333333-3333-4333-8333-333333333333'

const CARRO: VeiculoDoPedido = { id: 'v-carro', apelido: 'Carro da família', combustivel: 'flex', arquivado: false }
const MOTO: VeiculoDoPedido = { id: 'v-moto', apelido: 'Moto', combustivel: 'gasolina', arquivado: false }
const ELETRICO: VeiculoDoPedido = { id: 'v-eletrico', apelido: 'Elétrico', combustivel: 'eletrico', arquivado: false }
const ARQUIVADO: VeiculoDoPedido = { id: 'v-velho', apelido: 'Velho', combustivel: null, arquivado: true }

function repoFalso(o: { contas?: Record<string, { conta: ContaAPagar; paga: boolean }>; veiculos?: VeiculoDoPedido[]; registros?: RegistroKm[]; planos?: ItemDoPlano[]; vencimentos?: VencimentoDoVeiculo[]; pendentes?: PedidoDeAgenda[]; naHora?: number; compromissos?: Record<string, { origem: string | null; titulo?: string | null }>; pedidos?: PedidoDeAgenda[] } = {}) {
  const criados: NovoPedido[] = []
  const repo: PedidosRepo = {
    pendentesDaChave: async () => o.pendentes ?? [],
    contarDesde: async () => o.naHora ?? 0,
    criar: async (d) => {
      criados.push(d)
      return { id: 'novo', acao: d.acao, titulo: d.conta?.nome ?? d.gasto?.descricao ?? d.plano?.titulo ?? d.dados?.titulo ?? (d.veiculo?.acao === 'vencimento' ? d.veiculo.dados.nome : null) ?? null, dia: d.conta?.vencimento ?? d.gasto?.data ?? d.plano?.dia ?? d.dados?.dia ?? (d.veiculo ? (d.veiculo.acao === 'vencimento' ? d.veiculo.dados.novaData : d.veiculo.dados.data) : null), horaInicio: d.plano?.horaInicio ?? d.dados?.horaInicio ?? null, horaFim: d.plano?.horaFim ?? d.dados?.horaFim ?? null, local: d.plano?.local ?? d.dados?.local ?? null, compromissoId: d.compromissoId, valor: d.conta?.valor ?? d.gasto?.valor ?? d.plano?.valor ?? (d.veiculo && d.veiculo.acao !== 'km' ? d.veiculo.dados.valor : null) ?? null, grupo: d.conta?.grupo ?? d.gasto?.grupo ?? d.plano?.grupo ?? null, sub: d.conta?.sub ?? d.gasto?.sub ?? null, nota: d.gasto && d.gasto.nota !== '' ? d.gasto.nota : null, apelido: d.veiculo?.dados.apelido ?? null, km: d.veiculo && d.veiculo.acao !== 'vencimento' ? d.veiculo.dados.km : null, quantidade: d.veiculo?.acao === 'abastecimento' ? d.veiculo.dados.quantidade : null, tanqueCheio: d.veiculo?.acao === 'abastecimento' ? d.veiculo.dados.tanqueCheio : null, itens: d.veiculo?.acao === 'servico' ? d.veiculo.dados.itens : null, tipoVencimento: d.veiculo?.acao === 'vencimento' ? d.veiculo.dados.tipo : null, ...(d.valorDaConta ? { titulo: d.valorDaConta.nome, valor: d.valorDaConta.valor, contaId: d.valorDaConta.contaId, competencia: d.valorDaConta.competencia, alcance: d.valorDaConta.alcance, valorAnterior: d.valorDaConta.valorAnterior } : {}), expiraEm: d.expiraEm, decisao: null }
    },
    porId: async (chaveId, id) => (chaveId === 'k1' ? (o.pedidos ?? []).find((p) => p.id === id) ?? null : null),
    compromissosDoMuse: async () => [{ id: ID_MUSE, titulo: 'Dentista', dia: '2026-12-20', horaInicio: '09:00' }],
    compromissoDaCasa: async (_c, id) => o.compromissos?.[id] ?? null,
    categoriasDaCasa: async () => ({ grupos: ['Lazer', 'Moradia', 'Saúde'], regras: [{ grupo: 'Lazer', sub: 'Cinema' }] }),
    veiculosDaCasa: async (casaId) => (casaId === 'casa' ? (o.veiculos ?? [CARRO, MOTO, ELETRICO, ARQUIVADO]) : []),
    registrosDeKm: async () => o.registros ?? [],
    planosDoVeiculo: async () => o.planos ?? [],
    vencimentosDoVeiculo: async () => o.vencimentos ?? [],
    contaDaCasa: async (casaId, contaId) => (casaId === 'casa' ? (o.contas?.[contaId] ?? null) : null),
  }
  return { repo, criados }
}

const pendente = (p: Partial<PedidoDeAgenda> = {}): PedidoDeAgenda => ({ id: ID_PEDIDO, acao: 'criar', titulo: 'Dentista', dia: '2026-12-20', horaInicio: '09:00', horaFim: null, local: null, compromissoId: null, valor: null, grupo: null, sub: null, nota: null, expiraEm: '2026-12-13T15:00:00.000Z', decisao: null, ...p })

describe('proporCriarCompromisso', () => {
  it('cria o pedido pendente com a chave, a pessoa e a casa da chave, validade de 24 h, e responde só o que a lista branca deixa', async () => {
    const { repo, criados } = repoFalso()
    const r = await proporCriarCompromisso(repo, CTX, { titulo: 'Dentista', dia: '2026-12-20', horaInicio: '09:00' }, HOJE, AGORA)
    expect(r).toMatchObject({ ok: true, criado: true })
    expect(criados).toHaveLength(1)
    expect(criados[0]).toMatchObject({ chaveId: 'k1', userId: 'celio', casaId: 'casa', acao: 'criar', compromissoId: null, expiraEm: '2026-12-13T15:00:00.000Z' })
    if (r.ok) {
      expect(r.pedido.situacao).toBe('pendente')
      expect(Object.keys(r.pedido).sort()).toEqual(['acao', 'apelido', 'compromissoId', 'dia', 'expiraEm', 'grupo', 'horaFim', 'horaInicio', 'id', 'itens', 'km', 'local', 'nota', 'quantidade', 'situacao', 'sub', 'tanqueCheio', 'tipoVencimento', 'titulo', 'valor'])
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
      expect(Object.keys(r.pedido).sort()).toEqual(['acao', 'apelido', 'compromissoId', 'dia', 'expiraEm', 'grupo', 'horaFim', 'horaInicio', 'id', 'itens', 'km', 'local', 'nota', 'quantidade', 'situacao', 'sub', 'tanqueCheio', 'tipoVencimento', 'titulo', 'valor'])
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

describe('proporGasto', () => {
  const corpo = { descricao: 'Pipoca no cinema', valor: 42.9, data: '2026-12-11', grupo: 'lazer', sub: 'cinema', nota: 'Com as crianças' }
  it('cria o pedido pendente com a chave, a pessoa e a casa da chave, nomes oficiais e validade de 24 h', async () => {
    const { repo, criados } = repoFalso()
    const r = await proporGasto(repo, CTX, corpo, HOJE, AGORA)
    expect(r).toMatchObject({ ok: true, criado: true })
    expect(criados).toHaveLength(1)
    expect(criados[0]).toMatchObject({ chaveId: 'k1', userId: 'celio', casaId: 'casa', acao: 'gasto', dados: null, conta: null, compromissoId: null, expiraEm: '2026-12-13T15:00:00.000Z' })
    expect(criados[0].gasto).toEqual({ descricao: 'Pipoca no cinema', valor: 42.9, data: '2026-12-11', grupo: 'Lazer', sub: 'Cinema', nota: 'Com as crianças' })
    if (r.ok) {
      expect(r.pedido).toMatchObject({ acao: 'gasto', situacao: 'pendente', titulo: 'Pipoca no cinema', dia: '2026-12-11', valor: 42.9, grupo: 'Lazer', sub: 'Cinema', nota: 'Com as crianças' })
      expect(Object.keys(r.pedido).sort()).toEqual(['acao', 'apelido', 'compromissoId', 'dia', 'expiraEm', 'grupo', 'horaFim', 'horaInicio', 'id', 'itens', 'km', 'local', 'nota', 'quantidade', 'situacao', 'sub', 'tanqueCheio', 'tipoVencimento', 'titulo', 'valor'])
    }
  })
  it('só descrição e valor: data de hoje, sem categoria e sem nota', async () => {
    const { repo, criados } = repoFalso()
    await proporGasto(repo, CTX, { descricao: 'Padaria', valor: 15 }, HOJE, AGORA)
    expect(criados[0].gasto).toEqual({ descricao: 'Padaria', valor: 15, data: HOJE, grupo: null, sub: null, nota: '' })
  })
  it('a casa, a pessoa e a chave do corpo nunca valem (campo a mais = 400, nada criado)', async () => {
    const { repo, criados } = repoFalso()
    for (const extra of [{ casaId: 'outra' }, { userId: 'outro' }, { contaId: 'x' }]) {
      expect(await proporGasto(repo, CTX, { ...corpo, ...extra }, HOJE, AGORA)).toMatchObject({ ok: false, status: 400, erro: 'pedido-invalido' })
    }
    expect(criados).toHaveLength(0)
  })
  it('data futura, de mais de 7 dias, valor em texto, categoria e sub desconhecidas = 400 e nada criado', async () => {
    const { repo, criados } = repoFalso()
    for (const c of [{ ...corpo, data: '2026-12-13' }, { ...corpo, data: '2026-12-04' }, { ...corpo, valor: '42.9' }, { ...corpo, grupo: 'Viagem' }, { ...corpo, sub: 'Teatro' }, null]) {
      expect(await proporGasto(repo, CTX, c, HOJE, AGORA)).toMatchObject({ ok: false, status: 400, erro: 'pedido-invalido' })
    }
    expect(criados).toHaveLength(0)
  })
  it('pedido igual já pendente devolve o existente (200) em vez de criar outro', async () => {
    const existente = pendente({ acao: 'gasto', titulo: 'Pipoca no cinema', dia: '2026-12-11', horaInicio: null, valor: 42.9, grupo: 'Lazer', sub: 'Cinema', nota: 'Com as crianças' })
    const { repo, criados } = repoFalso({ pendentes: [existente] })
    expect(await proporGasto(repo, CTX, corpo, HOJE, AGORA)).toMatchObject({ ok: true, criado: false })
    expect(criados).toHaveLength(0)
  })
  it('gasto de mesmo valor em outro dia ou com outra nota não é o mesmo pedido', async () => {
    const existente = pendente({ acao: 'gasto', titulo: 'Pipoca no cinema', dia: '2026-12-11', horaInicio: null, valor: 42.9, grupo: 'Lazer', sub: 'Cinema', nota: 'Com as crianças' })
    const { repo, criados } = repoFalso({ pendentes: [existente] })
    expect(await proporGasto(repo, CTX, { ...corpo, data: '2026-12-10' }, HOJE, AGORA)).toMatchObject({ ok: true, criado: true })
    expect(await proporGasto(repo, CTX, { ...corpo, nota: 'Outra' }, HOJE, AGORA)).toMatchObject({ ok: true, criado: true })
    expect(criados).toHaveLength(2)
  })
  it('gasto no limite de 5 pendentes ou 10 por hora (compartilhado com os outros pedidos) = 429', async () => {
    const cinco = Array.from({ length: 5 }, (_, i) => pendente({ id: `p${i}`, titulo: `Outro ${i}` }))
    expect(await proporGasto(repoFalso({ pendentes: cinco }).repo, CTX, corpo, HOJE, AGORA)).toMatchObject({ ok: false, status: 429, erro: 'limite-de-pedidos' })
    expect(await proporGasto(repoFalso({ naHora: 10 }).repo, CTX, corpo, HOJE, AGORA)).toMatchObject({ ok: false, status: 429, erro: 'limite-de-pedidos' })
  })
  it('chama o aviso uma vez para o pedido novo', async () => {
    const { repo } = repoFalso()
    const vistos: PedidoDeAgenda[] = []
    await proporGasto(repo, CTX, corpo, HOJE, AGORA, (p) => void vistos.push(p))
    expect(vistos.map((p) => p.acao)).toEqual(['gasto'])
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

describe('proporPlano', () => {
  const plano = { titulo: 'Jantar de aniversário de casamento', dia: '2026-12-20', horaInicio: '20:00', valor: 450, grupo: 'lazer' }
  it('guarda o plano pendente com o nome oficial da categoria e sem confirmar nada', async () => {
    const { repo, criados } = repoFalso()
    const r = await proporPlano(repo, CTX, plano, HOJE, AGORA)
    expect(r).toMatchObject({ ok: true, criado: true })
    expect(criados).toHaveLength(1)
    expect(criados[0]).toMatchObject({ acao: 'plano', compromissoId: null, plano: { titulo: plano.titulo, valor: 450, grupo: 'Lazer' } })
    expect(criados[0].dados).toBeNull()
  })
  it('categoria desconhecida, valor ausente ou campo a mais = 400 e nada criado', async () => {
    const { repo, criados } = repoFalso()
    for (const corpo of [{ ...plano, grupo: 'Viagens' }, { titulo: 'x1', dia: '2026-12-20', grupo: 'Lazer' }, { ...plano, sub: 'Cinema' }]) {
      expect(await proporPlano(repo, CTX, corpo, HOJE, AGORA)).toMatchObject({ ok: false, status: 400, erro: 'pedido-invalido' })
    }
    expect(criados).toHaveLength(0)
  })
  it('plano igual a um pendente devolve o existente e não cria outro', async () => {
    const { repo, criados } = repoFalso({ pendentes: [pendente({ acao: 'plano', titulo: plano.titulo, dia: plano.dia, horaInicio: '20:00', valor: 450, grupo: 'Lazer' })] })
    const r = await proporPlano(repo, CTX, plano, HOJE, AGORA)
    expect(r).toMatchObject({ ok: true, criado: false })
    expect(criados).toHaveLength(0)
  })
})

// ---------- Pedidos de veículo (docs/passagem-muse-veiculos-escrita.md) ----------

describe('pedidos de veículo: o veículo vem do apelido, da casa da chave', () => {
  it('apelido sem diferenciar maiúsculas e acentos casa; o pedido é gravado com o apelido OFICIAL e o id do veículo conferido', async () => {
    const { repo, criados } = repoFalso()
    const r = await proporKm(repo, CTX, { apelido: 'CARRO da familia', km: 48200 }, HOJE, AGORA)
    expect(r).toMatchObject({ ok: true, criado: true })
    expect(criados[0]).toMatchObject({ acao: 'km', veiculo: { acao: 'km', veiculoId: 'v-carro', dados: { apelido: 'Carro da família', km: 48200, data: HOJE } }, conta: null, gasto: null, plano: null, dados: null })
  })
  it('apelido que não existe, de veículo arquivado ou de outra casa: 400 com os apelidos dos ativos, e nada é criado', async () => {
    const { repo, criados } = repoFalso()
    for (const apelido of ['Kombi', 'Velho']) {
      const r = await proporKm(repo, CTX, { apelido, km: 10 }, HOJE, AGORA)
      expect(r).toMatchObject({ ok: false, status: 400, erro: 'pedido-invalido' })
      if (!r.ok) expect(r.detalhe).toContain('Carro da família, Moto, Elétrico')
    }
    const outraCasa = await proporKm(repo, { ...CTX, casaId: 'outra' }, { apelido: 'Moto', km: 10 }, HOJE, AGORA)
    expect(outraCasa).toMatchObject({ ok: false, status: 400 })
    expect(criados).toHaveLength(0)
  })
  it('nunca aceita id do veículo, casa nem outro campo no corpo', async () => {
    const { repo, criados } = repoFalso()
    for (const extra of [{ veiculoId: 'v-carro' }, { casaId: 'casa' }, { id: 'v-carro' }, { placa: 'ABC1D23' }]) {
      expect(await proporKm(repo, CTX, { apelido: 'Moto', km: 10, ...extra }, HOJE, AGORA)).toMatchObject({ ok: false, status: 400 })
    }
    expect(criados).toHaveLength(0)
  })
  it('dois veículos com o mesmo apelido: recusa em vez de adivinhar', async () => {
    const { repo, criados } = repoFalso({ veiculos: [CARRO, { ...CARRO, id: 'v-2', apelido: 'CARRO DA FAMÍLIA' }] })
    const r = await proporKm(repo, CTX, { apelido: 'carro da família', km: 10 }, HOJE, AGORA)
    expect(r).toMatchObject({ ok: false, status: 400 })
    expect(criados).toHaveLength(0)
  })
})

describe('proporKm', () => {
  it('responde só o que a lista branca deixa: apelido e km, nunca id nem casa', async () => {
    const { repo } = repoFalso()
    const r = await proporKm(repo, CTX, { apelido: 'Moto', km: 12000 }, HOJE, AGORA)
    if (!r.ok) throw new Error('esperava ok')
    expect(r.pedido).toMatchObject({ acao: 'km', apelido: 'Moto', km: 12000, dia: HOJE, situacao: 'pendente' })
    expect(JSON.stringify(r.pedido)).not.toMatch(/v-moto|casa|veiculoId/)
  })
  it('km menor que o de um registro anterior é recusado com a mensagem do módulo (o km só cresce)', async () => {
    const { repo, criados } = repoFalso({ registros: [{ id: 'r1', origem: 'leitura', data: '2026-12-01', km: 50000 }] })
    const r = await proporKm(repo, CTX, { apelido: 'Moto', km: 49000 }, HOJE, AGORA)
    expect(r).toMatchObject({ ok: false, status: 400, erro: 'pedido-invalido' })
    if (!r.ok) expect(r.detalhe).toMatch(/km não pode ser menor que 50\.000/)
    expect(criados).toHaveLength(0)
  })
  it('km igual ao último vale', async () => {
    const { repo } = repoFalso({ registros: [{ id: 'r1', origem: 'leitura', data: '2026-12-01', km: 50000 }] })
    expect(await proporKm(repo, CTX, { apelido: 'Moto', km: 50000 }, HOJE, AGORA)).toMatchObject({ ok: true, criado: true })
  })
  it('km como texto é recusado', async () => {
    const { repo } = repoFalso()
    expect(await proporKm(repo, CTX, { apelido: 'Moto', km: '48.200' }, HOJE, AGORA)).toMatchObject({ ok: false, status: 400 })
  })
  it('pedido igual (mesmo veículo, km e dia) devolve o existente e não cria outro', async () => {
    const existente = pendente({ id: ID_PEDIDO, acao: 'km', titulo: null, dia: HOJE, horaInicio: null, apelido: 'Moto', km: 12000 })
    const { repo, criados } = repoFalso({ pendentes: [existente] })
    const r = await proporKm(repo, CTX, { apelido: 'moto', km: 12000 }, HOJE, AGORA)
    expect(r).toMatchObject({ ok: true, criado: false })
    if (r.ok) expect(r.pedido.id).toBe(ID_PEDIDO)
    expect(criados).toHaveLength(0)
  })
  it('limite de pedidos pendentes vale igual: 5 pendentes = 429', async () => {
    const cheios = Array.from({ length: 5 }, (_, i) => pendente({ id: `p${i}`, titulo: `Outro ${i}` }))
    const { repo, criados } = repoFalso({ pendentes: cheios })
    expect(await proporKm(repo, CTX, { apelido: 'Moto', km: 1 }, HOJE, AGORA)).toMatchObject({ ok: false, status: 429, erro: 'limite-de-pedidos' })
    expect(criados).toHaveLength(0)
  })
  it('avisa o dono só quando nasce um pedido novo (nunca no igual)', async () => {
    const { repo } = repoFalso()
    const avisos: string[] = []
    await proporKm(repo, CTX, { apelido: 'Moto', km: 5 }, HOJE, AGORA, (p) => avisos.push(p.id))
    expect(avisos).toEqual(['novo'])
  })
})

describe('proporAbastecimento', () => {
  const corpo = { apelido: 'Carro da família', quantidade: 38.5, km: 48500, tanqueCheio: true, valor: 230 }
  it('grava o abastecimento com valor opcional e a data de hoje por padrão', async () => {
    const { repo, criados } = repoFalso()
    expect(await proporAbastecimento(repo, CTX, { ...corpo, apelido: 'Carro da família' }, HOJE, AGORA)).toMatchObject({ ok: true, criado: true })
    expect(criados[0].veiculo).toEqual({ acao: 'abastecimento', veiculoId: 'v-carro', dados: { apelido: 'Carro da família', data: HOJE, quantidade: 38.5, km: 48500, tanqueCheio: true, valor: 230 } })
    const sem = await proporAbastecimento(repo, CTX, { apelido: 'Moto', quantidade: 9, km: 100, tanqueCheio: false }, HOJE, AGORA)
    expect(sem).toMatchObject({ ok: true })
    expect(criados[1].veiculo?.dados).toMatchObject({ valor: null })
  })
  it('apelido ruim é recusado antes de olhar o resto do pedido', async () => {
    const { repo, criados } = repoFalso()
    expect(await proporAbastecimento(repo, CTX, { ...corpo, apelido: 'Kombi' }, HOJE, AGORA)).toMatchObject({ ok: false, status: 400 })
    expect(criados).toHaveLength(0)
  })
  it('no elétrico, a mensagem de quantidade fala em kWh', async () => {
    const { repo } = repoFalso()
    const r = await proporAbastecimento(repo, CTX, { ...corpo, apelido: 'Elétrico', quantidade: 0 }, HOJE, AGORA)
    expect(r).toMatchObject({ ok: false, status: 400 })
    if (!r.ok) expect(r.detalhe).toContain('kWh')
  })
  it('campos fora da lista, quantidade em texto, data futura e km que diminui são recusados', async () => {
    const { repo, criados } = repoFalso({ registros: [{ id: 'r1', origem: 'abastecimento', data: '2026-12-10', km: 49000 }] })
    for (const c of [{ ...corpo, conta: 'Dinheiro' }, { ...corpo, quantidade: '38,5' }, { ...corpo, data: '2026-12-13' }, { ...corpo, tanqueCheio: undefined }, corpo]) {
      expect(await proporAbastecimento(repo, CTX, c, HOJE, AGORA)).toMatchObject({ ok: false, status: 400 })
    }
    expect(criados).toHaveLength(0)
  })
  it('a data pode ser de até 7 dias atrás, e o km é conferido pela data (abastecimento antigo cabe entre dois registros)', async () => {
    const { repo } = repoFalso({ registros: [{ id: 'r1', origem: 'leitura', data: '2026-12-01', km: 48000 }, { id: 'r2', origem: 'leitura', data: '2026-12-11', km: 49000 }] })
    expect(await proporAbastecimento(repo, CTX, { ...corpo, data: '2026-12-06', km: 48500 }, HOJE, AGORA)).toMatchObject({ ok: true })
    expect(await proporAbastecimento(repo, CTX, { ...corpo, data: '2026-12-06', km: 49500 }, HOJE, AGORA)).toMatchObject({ ok: false, status: 400 })
  })
})

describe('proporServico', () => {
  const corpo = { apelido: 'Carro da família', km: 48000, itens: ['Óleo e filtro'], valor: 420 }
  const planos: ItemDoPlano[] = [{ id: 'p1', nome: 'Óleo e filtro' }, { id: 'p2', nome: 'Pneus' }]
  it('item do plano e um item fora da lista são aceitos (o resto o serviço do app resolve ao confirmar)', async () => {
    const { repo, criados } = repoFalso({ planos })
    expect(await proporServico(repo, CTX, { ...corpo, itens: ['oleo e filtro', 'Alinhamento'] }, HOJE, AGORA)).toMatchObject({ ok: true, criado: true })
    expect(criados[0].veiculo?.dados).toMatchObject({ itens: ['oleo e filtro', 'Alinhamento'], km: 48000, valor: 420 })
  })
  it('dois itens fora da lista são recusados', async () => {
    const { repo, criados } = repoFalso({ planos })
    const r = await proporServico(repo, CTX, { ...corpo, itens: ['Alinhamento', 'Balanceamento'] }, HOJE, AGORA)
    expect(r).toMatchObject({ ok: false, status: 400 })
    expect(criados).toHaveLength(0)
  })
  it('a resposta mostra os itens em um texto só e nunca o id do veículo', async () => {
    const { repo } = repoFalso({ planos })
    const r = await proporServico(repo, CTX, { ...corpo, itens: ['Óleo e filtro', 'Pneus'] }, HOJE, AGORA)
    if (!r.ok) throw new Error('esperava ok')
    expect(r.pedido).toMatchObject({ acao: 'servico', apelido: 'Carro da família', itens: 'Óleo e filtro; Pneus', km: 48000 })
    expect(JSON.stringify(r.pedido)).not.toContain('v-carro')
  })
  it('km é obrigatório e segue a regra de só crescer', async () => {
    const { repo } = repoFalso({ planos, registros: [{ id: 'r1', origem: 'leitura', data: '2026-12-01', km: 50000 }] })
    expect(await proporServico(repo, CTX, { apelido: 'Carro da família', itens: ['Pneus'] }, HOJE, AGORA)).toMatchObject({ ok: false, status: 400 })
    expect(await proporServico(repo, CTX, corpo, HOJE, AGORA)).toMatchObject({ ok: false, status: 400 })
  })
  it('pedido igual, com os itens em outra ordem e sem acento, devolve o existente', async () => {
    const existente = pendente({ id: ID_PEDIDO, acao: 'servico', titulo: null, dia: HOJE, horaInicio: null, apelido: 'Carro da família', km: 48000, itens: ['Óleo e filtro', 'Pneus'], valor: 420 })
    const { repo, criados } = repoFalso({ planos, pendentes: [existente] })
    const r = await proporServico(repo, CTX, { ...corpo, itens: ['pneus', 'OLEO E FILTRO'] }, HOJE, AGORA)
    expect(r).toMatchObject({ ok: true, criado: false })
    expect(criados).toHaveLength(0)
  })
})

describe('proporVencimento', () => {
  const venc = (o: Partial<VencimentoDoVeiculo> = {}): VencimentoDoVeiculo => ({ id: 'vc1', tipo: 'ipva', nome: null, venceEm: '2027-01-10', contaAberta: false, ...o })
  const corpo = { apelido: 'Carro da família', tipo: 'ipva', novaData: '2028-01-10', valor: 1200 }
  it('renova o vencimento que existe: grava o tipo, a nova data e o valor', async () => {
    const { repo, criados } = repoFalso({ vencimentos: [venc()] })
    expect(await proporVencimento(repo, CTX, corpo, AGORA)).toMatchObject({ ok: true, criado: true })
    expect(criados[0].veiculo).toEqual({ acao: 'vencimento', veiculoId: 'v-carro', dados: { apelido: 'Carro da família', tipo: 'ipva', nome: null, novaData: '2028-01-10', valor: 1200 } })
  })
  it('o tipo "outro" acha o vencimento pelo nome, e o nome vai em titulo', async () => {
    const { repo } = repoFalso({ vencimentos: [venc({ id: 'vc2', tipo: 'outro', nome: 'Vistoria', venceEm: '2027-03-01' })] })
    const r = await proporVencimento(repo, CTX, { apelido: 'Carro da família', tipo: 'outro', nome: 'vistoria', novaData: '2028-03-01' }, AGORA)
    if (!r.ok) throw new Error('esperava ok')
    expect(r.pedido).toMatchObject({ acao: 'vencimento', titulo: 'vistoria', dia: '2028-03-01', tipoVencimento: 'outro' })
  })
  it('vencimento que não existe, nova data que não é depois da atual, CNH e conta a pagar aberta são recusados', async () => {
    const { repo, criados } = repoFalso({ vencimentos: [venc()] })
    for (const c of [{ ...corpo, tipo: 'seguro' }, { ...corpo, novaData: '2027-01-10' }, { ...corpo, tipo: 'cnh' }]) {
      expect(await proporVencimento(repo, CTX, c, AGORA)).toMatchObject({ ok: false, status: 400, erro: 'pedido-invalido' })
    }
    const aberta = repoFalso({ vencimentos: [venc({ contaAberta: true })] })
    const r = await proporVencimento(aberta.repo, CTX, corpo, AGORA)
    expect(r).toMatchObject({ ok: false, status: 400 })
    if (!r.ok) expect(r.detalhe).toMatch(/conta a pagar aberta/)
    expect(criados).toHaveLength(0)
    expect(aberta.criados).toHaveLength(0)
  })
  it('nome em tipo fixo e campo fora da lista são recusados', async () => {
    const { repo } = repoFalso({ vencimentos: [venc()] })
    expect(await proporVencimento(repo, CTX, { ...corpo, nome: 'IPVA' }, AGORA)).toMatchObject({ ok: false, status: 400 })
    expect(await proporVencimento(repo, CTX, { ...corpo, contaId: 'c1' }, AGORA)).toMatchObject({ ok: false, status: 400 })
  })
})

describe('proporValorDaConta (só o Claude)', () => {
  const LUZ_ID = '44444444-4444-4444-8444-444444444444'
  const luz: ContaAPagar = { id: LUZ_ID, nome: 'ENERGIA ELÉTRICA', grupo: 'Moradia', sub: null, recorrencia: 'mensal', dia: 7, mes: null, dataAvulsa: null, valorEstimado: 280, inicio: '2026-12', fim: null, noCartao: false, transacaoOrigemId: null }
  const contas = { [LUZ_ID]: { conta: luz, paga: false } }
  const corpo = (o: Record<string, unknown> = {}) => ({ id: `conta:${LUZ_ID}:2027-01`, valor: 236.55, alcance: 'mes', ...o })

  it('mês: guarda a conta, o mês, o novo valor e o valor que valia; responde com os campos do pedido', async () => {
    const { repo, criados } = repoFalso({ contas })
    const r = await proporValorDaConta(repo, CTX, corpo(), HOJE, AGORA)
    expect(r).toMatchObject({ ok: true, criado: true })
    expect(criados[0]).toMatchObject({ acao: 'valor_conta', valorDaConta: { contaId: LUZ_ID, competencia: '2027-01', alcance: 'mes', valor: 236.55, valorAnterior: 280, nome: 'ENERGIA ELÉTRICA' } })
    if (r.ok) expect(r.pedido).toMatchObject({ acao: 'valor_conta', titulo: 'ENERGIA ELÉTRICA', valor: 236.55, alcance: 'mes', competencia: '2027-01', valorAnterior: 280 })
  })

  it('conta: muda o estimado; o mês não é guardado', async () => {
    const { repo, criados } = repoFalso({ contas })
    expect(await proporValorDaConta(repo, CTX, corpo({ alcance: 'conta', valor: 250 }), HOJE, AGORA)).toMatchObject({ ok: true })
    expect(criados[0].valorDaConta).toMatchObject({ competencia: null, alcance: 'conta', valor: 250, valorAnterior: 280 })
  })

  it('o mês já ajustado conta como valor anterior', async () => {
    const { repo, criados } = repoFalso({ contas: { [LUZ_ID]: { conta: { ...luz, valoresDoMes: { '2027-01': 240 } }, paga: false } } })
    expect(await proporValorDaConta(repo, CTX, corpo(), HOJE, AGORA)).toMatchObject({ ok: true })
    expect(criados[0].valorDaConta?.valorAnterior).toBe(240)
  })

  it('conta de outra casa ou que não existe: não encontrado; nada é gravado', async () => {
    const { repo, criados } = repoFalso({ contas })
    expect(await proporValorDaConta(repo, CTX, corpo({ id: 'conta:55555555-5555-4555-8555-555555555555:2027-01' }), HOJE, AGORA)).toMatchObject({ ok: false, status: 404, erro: 'nao-encontrado' })
    expect(await proporValorDaConta(repo, { ...CTX, casaId: 'outra' }, corpo(), HOJE, AGORA)).toMatchObject({ ok: false, status: 404 })
    expect(criados).toHaveLength(0)
  })

  it('recusa mês pago, mesmo valor, avulsa no alcance mes e forma errada', async () => {
    const pago = repoFalso({ contas: { [LUZ_ID]: { conta: luz, paga: true } } })
    expect(await proporValorDaConta(pago.repo, CTX, corpo(), HOJE, AGORA)).toMatchObject({ ok: false, status: 400 })
    const { repo, criados } = repoFalso({ contas: { [LUZ_ID]: { conta: luz, paga: false }, [ID_PEDIDO]: { conta: { ...luz, id: ID_PEDIDO, recorrencia: 'avulsa', dia: null, dataAvulsa: '2027-01-10' }, paga: false } } })
    expect(await proporValorDaConta(repo, CTX, corpo({ valor: 280 }), HOJE, AGORA)).toMatchObject({ ok: false, detalhe: 'A conta já está com esse valor. Nada a propor.' })
    expect(await proporValorDaConta(repo, CTX, corpo({ id: `conta:${ID_PEDIDO}:2027-01` }), HOJE, AGORA)).toMatchObject({ ok: false, detalhe: 'Conta avulsa tem um mês só. Use o alcance "conta".' })
    expect(await proporValorDaConta(repo, CTX, corpo({ valor: '236,55' }), HOJE, AGORA)).toMatchObject({ ok: false, status: 400 })
    expect(await proporValorDaConta(repo, CTX, corpo({ alcance: 'tudo' }), HOJE, AGORA)).toMatchObject({ ok: false, status: 400 })
    expect(await proporValorDaConta(repo, CTX, corpo({ vencimento: '2027-01-10' }), HOJE, AGORA)).toMatchObject({ ok: false, status: 400 })
    expect(criados).toHaveLength(0)
  })

  it('o mesmo pedido pendente não cria outro', async () => {
    const igual = pendente({ id: ID_PEDIDO, acao: 'valor_conta', titulo: 'ENERGIA ELÉTRICA', dia: null, horaInicio: null, valor: 236.55, contaId: LUZ_ID, competencia: '2027-01', alcance: 'mes', valorAnterior: 280 })
    const { repo, criados } = repoFalso({ contas, pendentes: [igual] })
    expect(await proporValorDaConta(repo, CTX, corpo(), HOJE, AGORA)).toMatchObject({ ok: true, criado: false })
    expect(criados).toHaveLength(0)
  })
})
