import { describe, expect, it, vi } from 'vitest'
import type { Membro } from '@/lib/quadro/agenda'
import type { Pedido, RespostaDeAdulto } from '@/lib/quadro/pedidos'
import { criarPedido, pedirAlteracao, responderPedido, verPedido, type PedidosRepo } from './quadro-pedidos'

const ID = '11111111-1111-4111-8111-111111111111'
const ALVO = '22222222-2222-4222-8222-222222222222'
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
    alvoDoFilho: async (_c, _f, id) => (id === ALVO ? { alvo: { id: ALVO, titulo: 'Dentista', dia: '2026-12-18', filhos: ['leo'] }, liberado: true } : null),
    contarAbertosDoAlvo: async () => 0,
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

describe('pedirAlteracao', () => {
  const mudar = { tipo: 'mudar', compromissoId: ALVO, dia: '2026-12-20', horaInicio: '10:00', recado: 'Tenho prova' }

  it('o filho liberado pede para mudar: o pedido leva o compromisso, e só os adultos são avisados', async () => {
    const r = repo('filho')
    const avisar = vi.fn(async () => {})
    expect(await pedirAlteracao(r, 'leo', mudar, HOJE, avisar)).toEqual({ ok: true })
    expect(r.criar).toHaveBeenCalledWith('casa', 'leo', { titulo: 'Dentista', dia: '2026-12-20', horaInicio: '10:00', local: null, recado: 'Tenho prova', alteracao: { tipo: 'mudar', alvoId: ALVO, alvoTitulo: 'Dentista' } })
    expect(avisar).toHaveBeenCalledWith(['ana', 'beto'], expect.objectContaining({ corpo: 'Léo fez um pedido de permissão.' }))
  })
  it('cancelar vale para o dia do compromisso quando nenhum é informado', async () => {
    const r = repo('filho')
    expect(await pedirAlteracao(r, 'leo', { tipo: 'cancelar', compromissoId: ALVO }, HOJE)).toEqual({ ok: true })
    expect(r.criar).toHaveBeenCalledWith('casa', 'leo', expect.objectContaining({ dia: '2026-12-18', alteracao: { tipo: 'cancelar', alvoId: ALVO, alvoTitulo: 'Dentista' } }))
  })
  it('adulto, tablet e sem acesso não pedem alteração', async () => {
    for (const papel of ['adulto', 'quadro'] as const) {
      const r = repo(papel)
      expect((await pedirAlteracao(r, 'x', mudar, HOJE)).ok).toBe(false)
      expect(r.criar).not.toHaveBeenCalled()
    }
    expect((await pedirAlteracao(repo('filho', { contexto: async () => null }), 'leo', mudar, HOJE)).ok).toBe(false)
  })
  it('compromisso que não existe, id ruim, não liberado ou de outro filho respondem igual e nada é criado', async () => {
    const casos: Partial<PedidosRepo>[] = [
      {},
      { alvoDoFilho: async () => ({ alvo: { id: ALVO, titulo: 'Dentista', dia: '2026-12-18', filhos: ['leo'] }, liberado: false }) },
      { alvoDoFilho: async () => ({ alvo: { id: ALVO, titulo: 'Dentista', dia: '2026-12-18', filhos: ['davi'] }, liberado: true }) },
      { alvoDoFilho: async () => null },
    ]
    const ids = [{ compromissoId: 'xx' }, {}, {}, {}]
    const respostas: unknown[] = []
    for (let i = 0; i < casos.length; i++) {
      const r = repo('filho', casos[i])
      respostas.push(await pedirAlteracao(r, 'leo', { ...mudar, ...ids[i] }, HOJE))
      expect(r.criar).not.toHaveBeenCalled()
    }
    expect(new Set(respostas.map((x) => JSON.stringify(x))).size).toBe(1)
    expect(respostas[0]).toEqual({ ok: false, erro: 'Compromisso não encontrado.' })
  })
  it('id ruim nem chega a consultar o banco', async () => {
    const alvoDoFilho = vi.fn(async () => null)
    await pedirAlteracao(repo('filho', { alvoDoFilho }), 'leo', { ...mudar, compromissoId: 'xx' }, HOJE)
    expect(alvoDoFilho).not.toHaveBeenCalled()
  })
  it('limita os pedidos abertos e o pedido repetido sobre o mesmo compromisso', async () => {
    const cheio = repo('filho', { contarAbertosDoFilho: async () => 10 })
    expect((await pedirAlteracao(cheio, 'leo', mudar, HOJE)).ok).toBe(false)
    const repetido = repo('filho', { contarAbertosDoAlvo: async () => 1 })
    expect(await pedirAlteracao(repetido, 'leo', mudar, HOJE)).toEqual({ ok: false, erro: 'Você já pediu algo sobre esse compromisso. Espere os seus pais responderem.' })
    expect(cheio.criar).not.toHaveBeenCalled()
    expect(repetido.criar).not.toHaveBeenCalled()
  })
  it('dado inválido (tipo, dia passado) é recusado sem criar', async () => {
    const r = repo('filho')
    expect((await pedirAlteracao(r, 'leo', { ...mudar, tipo: 'apagar' }, HOJE)).ok).toBe(false)
    expect((await pedirAlteracao(r, 'leo', { ...mudar, dia: '2026-12-01' }, HOJE)).ok).toBe(false)
    expect((await pedirAlteracao(r, 'leo', { ...mudar, dia: undefined }, HOJE)).ok).toBe(false)
    expect(r.criar).not.toHaveBeenCalled()
  })
  it('aprovar o pedido de alteração NÃO cria compromisso; o filho é avisado', async () => {
    const r = repo('adulto', { pedido: async () => ({ ...PEDIDO, tipo: 'mudar', alvoId: ALVO, alvoTitulo: 'Dentista' }) })
    const avisar = vi.fn(async () => {})
    await verPedido(r, 'ana', ID, avisar)
    await responderPedido(r, 'ana', { pedidoId: ID, decisao: 'pode' }, avisar)
    await verPedido(r, 'beto', ID, avisar)
    expect(r.fechar).toHaveBeenCalledWith('casa', ID, expect.objectContaining({ situacao: 'aprovado', compromisso: null }))
    expect(avisar).toHaveBeenCalledWith(['leo'], expect.objectContaining({ corpo: 'Seu pedido tem resposta: pode!' }))
  })
  it('já o pedido novo continua virando compromisso quando aprovado', async () => {
    const r = repo()
    await verPedido(r, 'ana', ID)
    await responderPedido(r, 'ana', { pedidoId: ID, decisao: 'pode' })
    await verPedido(r, 'beto', ID)
    expect(r.fechar).toHaveBeenCalledWith('casa', ID, expect.objectContaining({ situacao: 'aprovado', compromisso: expect.objectContaining({ dados: expect.objectContaining({ titulo: 'Aniversário do João' }) }) }))
  })
})
