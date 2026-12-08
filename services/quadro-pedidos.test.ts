import { describe, expect, it, vi } from 'vitest'
import type { Membro } from '@/lib/quadro/agenda'
import type { Pedido, RespostaDeAdulto } from '@/lib/quadro/pedidos'
import { criarPedido, responderPedido, verPedido, type PedidosRepo } from './quadro-pedidos'

const ID = '11111111-1111-4111-8111-111111111111'
const HOJE = '2026-12-04'
const MEMBROS: Membro[] = [
  { userId: 'ana', nome: 'Ana', papel: 'adulto' },
  { userId: 'beto', nome: 'Beto', papel: 'adulto' },
  { userId: 'leo', nome: 'Léo', papel: 'filho' },
  { userId: 'tab', nome: null, papel: 'quadro' },
]
const PEDIDO: Pedido = { id: ID, filhoId: 'leo', titulo: 'Aniversário do João', dia: '2026-12-12', horaInicio: '15:00', local: 'Casa do João', recado: null, situacao: 'aberto', recadoResposta: null, compromissoId: null, criadaEm: '2026-12-04T10:00:00Z' }

// Um banco de mentira que lembra quem viu e quem respondeu, para testar a regra de ponta a ponta.
function repo(papel: 'adulto' | 'filho' | 'quadro' = 'adulto', o: Partial<PedidosRepo> = {}, situacao: Pedido['situacao'] = 'aberto') {
  const vistos = new Set<string>()
  const respostas = new Map<string, RespostaDeAdulto>()
  const r: PedidosRepo = {
    contexto: async () => ({ casaId: 'casa', papel }),
    membros: async () => MEMBROS,
    pedido: async (_c, id) => (id === ID ? { ...PEDIDO, situacao } : null),
    contarAbertosDoFilho: async () => 0,
    criar: vi.fn(async () => {}),
    registrarVisto: vi.fn(async (_c, _p, u) => { vistos.add(u) }),
    gravarResposta: vi.fn(async (_c, _p, u, decisao, recado) => { respostas.set(u, { userId: u, decisao, recado }) }),
    vistos: async () => [...vistos],
    respostas: async () => [...respostas.values()],
    fechar: vi.fn(async () => {}),
    ...o,
  }
  return Object.assign(r, { vistosSet: vistos, respostasMap: respostas })
}

describe('criarPedido', () => {
  it('o filho cria e os adultos são avisados (só eles)', async () => {
    const r = repo('filho')
    const avisar = vi.fn(async () => {})
    expect(await criarPedido(r, 'leo', { titulo: 'Aniversário', dia: '2026-12-12' }, HOJE, avisar)).toEqual({ ok: true })
    expect(r.criar).toHaveBeenCalledWith('casa', 'leo', expect.objectContaining({ titulo: 'Aniversário' }))
    expect(avisar).toHaveBeenCalledWith(['ana', 'beto'], expect.objectContaining({ corpo: 'Léo fez um pedido de permissão.' }))
  })
  it('adulto, tablet e sem acesso não criam pedido', async () => {
    for (const papel of ['adulto', 'quadro'] as const) {
      const r = repo(papel)
      expect((await criarPedido(r, 'x', { titulo: 'a', dia: '2026-12-12' }, HOJE)).ok).toBe(false)
      expect(r.criar).not.toHaveBeenCalled()
    }
    const n = repo('filho', { contexto: async () => null })
    expect((await criarPedido(n, 'x', { titulo: 'a', dia: '2026-12-12' }, HOJE)).ok).toBe(false)
  })
  it('limita os pedidos sem resposta e recusa dados inválidos', async () => {
    const cheio = repo('filho', { contarAbertosDoFilho: async () => 10 })
    expect((await criarPedido(cheio, 'leo', { titulo: 'a', dia: '2026-12-12' }, HOJE)).ok).toBe(false)
    expect(cheio.criar).not.toHaveBeenCalled()
    const r = repo('filho')
    expect((await criarPedido(r, 'leo', { titulo: '', dia: '2026-12-12' }, HOJE)).ok).toBe(false)
    expect((await criarPedido(r, 'leo', { titulo: 'a', dia: '2026-12-01' }, HOJE)).ok).toBe(false)
  })
  it('um erro no aviso não desfaz o pedido (o avisador não lança)', async () => {
    const r = repo('filho')
    expect((await criarPedido(r, 'leo', { titulo: 'a', dia: '2026-12-12' }, HOJE, async () => {})).ok).toBe(true)
  })
})

describe('a regra "os dois viram": ver e responder', () => {
  it('um adulto responde Pode, mas o outro ainda não viu: nada é decidido e o filho não é avisado', async () => {
    const r = repo()
    const avisar = vi.fn(async () => {})
    expect(await responderPedido(r, 'ana', { pedidoId: ID, decisao: 'pode' }, avisar)).toEqual({ ok: true })
    expect(r.fechar).not.toHaveBeenCalled()
    expect(avisar).not.toHaveBeenCalled()
  })
  it('quando o segundo adulto só abre o pedido, a decisão sai: aprovado vira compromisso e o filho é avisado', async () => {
    const r = repo()
    const avisar = vi.fn(async () => {})
    await responderPedido(r, 'ana', { pedidoId: ID, decisao: 'pode', recado: ' divirta-se ' }, avisar)
    await verPedido(r, 'beto', ID, avisar)
    expect(r.fechar).toHaveBeenCalledTimes(1)
    expect(r.fechar).toHaveBeenCalledWith('casa', ID, {
      situacao: 'aprovado',
      recadoResposta: 'divirta-se',
      compromisso: {
        dados: expect.objectContaining({ titulo: 'Aniversário do João', dia: '2026-12-12', horaInicio: '15:00', paraTodos: false, soAdultos: false }),
        criadoPor: 'beto',
        convidados: ['leo', 'ana', 'beto'],
      },
    })
    expect(avisar).toHaveBeenCalledWith(['leo'], expect.objectContaining({ corpo: 'Seu pedido tem resposta: pode!' }))
  })
  it('Não pode (os dois viram): negado, sem compromisso', async () => {
    const r = repo()
    await verPedido(r, 'ana', ID)
    await responderPedido(r, 'beto', { pedidoId: ID, decisao: 'nao_pode' })
    expect(r.fechar).toHaveBeenCalledWith('casa', ID, { situacao: 'negado', recadoResposta: null, compromisso: null })
  })
  it('respostas diferentes: o pedido volta para conversar', async () => {
    const r = repo()
    await responderPedido(r, 'ana', { pedidoId: ID, decisao: 'pode' })
    await responderPedido(r, 'beto', { pedidoId: ID, decisao: 'nao_pode' })
    expect(r.fechar).toHaveBeenLastCalledWith('casa', ID, expect.objectContaining({ situacao: 'conversar', compromisso: null }))
  })
  it('em "conversar", um adulto muda a resposta e o pedido é decidido', async () => {
    const r = repo('adulto', {}, 'conversar')
    r.vistosSet.add('ana'); r.vistosSet.add('beto')
    r.respostasMap.set('ana', { userId: 'ana', decisao: 'pode', recado: null })
    r.respostasMap.set('beto', { userId: 'beto', decisao: 'nao_pode', recado: null })
    await responderPedido(r, 'beto', { pedidoId: ID, decisao: 'pode' })
    expect(r.fechar).toHaveBeenCalledWith('casa', ID, expect.objectContaining({ situacao: 'aprovado' }))
  })
  it('pedido já decidido não aceita mais resposta', async () => {
    const r = repo('adulto', {}, 'aprovado')
    expect((await responderPedido(r, 'ana', { pedidoId: ID, decisao: 'pode' })).ok).toBe(false)
    expect((await verPedido(r, 'ana', ID)).ok).toBe(false)
    expect(r.gravarResposta).not.toHaveBeenCalled()
  })
})

describe('quem pode ver e responder', () => {
  it('filho, tablet e sem acesso não veem nem respondem', async () => {
    for (const papel of ['filho', 'quadro'] as const) {
      const r = repo(papel)
      expect((await verPedido(r, 'x', ID)).ok).toBe(false)
      expect((await responderPedido(r, 'x', { pedidoId: ID, decisao: 'pode' })).ok).toBe(false)
      expect(r.registrarVisto).not.toHaveBeenCalled()
      expect(r.gravarResposta).not.toHaveBeenCalled()
    }
    const n = repo('adulto', { contexto: async () => null })
    expect((await verPedido(n, 'x', ID)).ok).toBe(false)
  })
  it('id inválido, pedido de outra casa e resposta inválida são recusados', async () => {
    const r = repo()
    expect((await verPedido(r, 'ana', 'x')).ok).toBe(false)
    expect((await verPedido(r, 'ana', '22222222-2222-4222-8222-222222222222')).ok).toBe(false)
    expect((await responderPedido(r, 'ana', { pedidoId: ID, decisao: 'talvez' })).ok).toBe(false)
    expect(r.registrarVisto).not.toHaveBeenCalled()
  })
})
