import { describe, expect, it } from 'vitest'
import { FERRAMENTAS } from '@/lib/mcp/ferramentas'
import type { PedidoDeAgenda } from '@/lib/muse/respostas'
import { ErroDeUso } from './mcp-leituras'
import { FERRAMENTAS_DE_PEDIDO, PROPOSTAS, TEXTO_CONFIRMAR_NO_LEVIA, TEXTO_CONTA_NAO_ACHADA, TEXTO_LIMITE_DE_PEDIDOS, TEXTO_NAO_ACHEI, proporPeloClaude, verCriadosPeloClaude, verPedidoDoClaude } from './mcp-pedidos'
import type { NovoPedido, PedidosRepo } from './muse-pedidos'

const AGORA = new Date('2026-12-28T15:00:00Z')
const HOJE = '2026-12-28'
const CTX = { userId: 'celio', casaId: 'casa', conexaoId: 'conexao-1' }
const ID_CLAUDE = '11111111-1111-4111-8111-111111111111'
const ID_MUSE = '22222222-2222-4222-8222-222222222222'
const ID_PEDIDO = '33333333-3333-4333-8333-333333333333'

function repoFalso(o: { naHora?: number; pedidos?: PedidoDeAgenda[] } = {}) {
  const criados: NovoPedido[] = []
  const quemPediu: string[] = []
  const repo: PedidosRepo = {
    origem: 'claude',
    pendentesDaChave: async (id) => {
      quemPediu.push(id)
      return []
    },
    contarDesde: async () => o.naHora ?? 0,
    criar: async (d) => {
      criados.push(d)
      return { id: 'novo', acao: d.acao, titulo: d.dados?.titulo ?? null, dia: d.dados?.dia ?? null, horaInicio: d.dados?.horaInicio ?? null, horaFim: null, local: null, compromissoId: d.compromissoId, valor: null, grupo: null, sub: null, nota: null, expiraEm: d.expiraEm, decisao: null }
    },
    porId: async (id, pedido) => (id === 'conexao-1' ? (o.pedidos ?? []).find((p) => p.id === pedido) ?? null : null),
    compromissosDoMuse: async () => [{ id: ID_CLAUDE, titulo: 'Jantar', dia: '2026-12-30', horaInicio: '20:00' }],
    compromissoDaCasa: async (_c, id) => (id === ID_CLAUDE ? { origem: 'claude', titulo: 'Jantar' } : id === ID_MUSE ? { origem: 'muse', titulo: 'Dentista' } : null),
    categoriasDaCasa: async () => ({ grupos: ['Lazer'], regras: [] }),
    veiculosDaCasa: async () => [],
    registrosDeKm: async () => [],
    planosDoVeiculo: async () => [],
    vencimentosDoVeiculo: async () => [],
    contaDaCasa: async () => null,
  }
  return { repo, criados, quemPediu }
}

describe('ferramentas de pedido do conector', () => {
  it('atende exatamente os 10 pedidos do catálogo, mais ver_pedido e os compromissos criados pelo Claude', () => {
    const pedidos = FERRAMENTAS.filter((f) => f.tipo === 'pedido').map((f) => f.nome).sort()
    expect(Object.keys(PROPOSTAS).sort()).toEqual(pedidos)
    expect([...FERRAMENTAS_DE_PEDIDO].sort()).toEqual([...pedidos, 'ver_compromissos_criados_pelo_claude', 'ver_pedido'].sort())
  })

  it('cria o pedido pendente com a conexão no lugar da chave, a pessoa e a casa do login, e diz que falta confirmar no Levia', async () => {
    const { repo, criados } = repoFalso()
    const r = await proporPeloClaude(repo, 'propor_compromisso', CTX, { titulo: 'Jantar', dia: '2026-12-30', horaInicio: '20:00' }, HOJE, AGORA)
    expect(criados).toHaveLength(1)
    expect(criados[0]).toMatchObject({ chaveId: 'conexao-1', userId: 'celio', casaId: 'casa', acao: 'criar' })
    expect(r.situacao).toBe(TEXTO_CONFIRMAR_NO_LEVIA)
    expect((r.pedido as Record<string, unknown>).situacao).toBe('pendente')
  })

  it('a casa e a pessoa nunca vêm da entrada: campo a mais é recusado como erro de uso, sem criar nada', async () => {
    const { repo, criados } = repoFalso()
    await expect(proporPeloClaude(repo, 'propor_compromisso', CTX, { titulo: 'Jantar', dia: '2026-12-30', casaId: 'outra' }, HOJE, AGORA)).rejects.toBeInstanceOf(ErroDeUso)
    expect(criados).toHaveLength(0)
  })

  it('limite de pedidos vira texto para o Claude, sem criar', async () => {
    const { repo, criados } = repoFalso({ naHora: 10 })
    await expect(proporPeloClaude(repo, 'propor_compromisso', CTX, { titulo: 'Jantar', dia: '2026-12-30' }, HOJE, AGORA)).rejects.toThrow(TEXTO_LIMITE_DE_PEDIDOS)
    expect(criados).toHaveLength(0)
  })

  it('novo valor de conta que não é da casa responde "não encontrei esta conta", sem gravar', async () => {
    const { repo, criados } = repoFalso()
    await expect(proporPeloClaude(repo, 'propor_valor_da_conta', CTX, { id: `conta:${ID_CLAUDE}:2027-01`, valor: 236.55, alcance: 'mes' }, HOJE, AGORA)).rejects.toThrow(TEXTO_CONTA_NAO_ACHADA)
    await expect(proporPeloClaude(repo, 'propor_valor_da_conta', CTX, { id: 'conta:x:2027-01', valor: 236.55, alcance: 'mes' }, HOJE, AGORA)).rejects.toThrow(ErroDeUso)
    expect(criados).toHaveLength(0)
  })

  it('só propõe excluir compromisso que entrou por pedido do Claude: o do Muse e o do app respondem "não encontrei"', async () => {
    const { repo, criados } = repoFalso()
    await proporPeloClaude(repo, 'propor_excluir_compromisso', CTX, { compromissoId: ID_CLAUDE }, HOJE, AGORA)
    expect(criados).toHaveLength(1)
    await expect(proporPeloClaude(repo, 'propor_excluir_compromisso', CTX, { compromissoId: ID_MUSE }, HOJE, AGORA)).rejects.toThrow(TEXTO_NAO_ACHEI)
    await expect(proporPeloClaude(repo, 'propor_excluir_compromisso', CTX, { compromissoId: '44444444-4444-4444-8444-444444444444' }, HOJE, AGORA)).rejects.toThrow(TEXTO_NAO_ACHEI)
    expect(criados).toHaveLength(1)
  })

  it('ver_pedido mostra só o pedido desta conexão', async () => {
    const pedido: PedidoDeAgenda = { id: ID_PEDIDO, acao: 'criar', titulo: 'Jantar', dia: '2026-12-30', horaInicio: null, horaFim: null, local: null, compromissoId: null, valor: null, grupo: null, sub: null, nota: null, expiraEm: '2026-12-29T15:00:00.000Z', decisao: 'confirmado' }
    const { repo } = repoFalso({ pedidos: [pedido] })
    expect(await verPedidoDoClaude(repo, CTX, { id: ID_PEDIDO }, AGORA)).toMatchObject({ id: ID_PEDIDO, situacao: 'confirmado' })
    await expect(verPedidoDoClaude(repo, { ...CTX, conexaoId: 'outra' }, { id: ID_PEDIDO }, AGORA)).rejects.toBeInstanceOf(ErroDeUso)
    await expect(verPedidoDoClaude(repo, CTX, { id: 'nao-e-uuid' }, AGORA)).rejects.toBeInstanceOf(ErroDeUso)
  })

  it('compromissos criados pelo Claude saem pela lista branca', async () => {
    const { repo } = repoFalso()
    expect(await verCriadosPeloClaude(repo, CTX, HOJE)).toEqual([{ id: ID_CLAUDE, titulo: 'Jantar', dia: '2026-12-30', horaInicio: '20:00' }])
  })
})
