import { describe, expect, it, vi } from 'vitest'
import type { CompromissoVisto, PedidoDoDono } from '@/lib/muse/pedidos-dono'
import {
  ERRO_DECISAO_GASTO_EM_BREVE, ERRO_DECISAO_JA_DECIDIDO, ERRO_DECISAO_NAO_ACHEI, ERRO_DECISAO_OUTRA_CASA, ERRO_DECISAO_SEM_PERMISSAO, ERRO_DECISAO_SUMIU, ERRO_DECISAO_VENCEU,
  confirmarPedidoDoMuse, limparPedidosAntigos, listarPedidosDoMuse, recusarPedidoDoMuse, type DecisoesRepo, type QuemDecide,
} from './muse-decisoes'
import type { ContasAPagarRepo } from './contas-a-pagar'
import type { AgendaRepo } from './quadro-agenda'

const AGORA = new Date('2026-12-12T15:00:00Z')
const HOJE = '2026-12-12'
const ID = '11111111-1111-4111-8111-111111111111'
const ALVO = '22222222-2222-4222-8222-222222222222'
const DONO: QuemDecide = { userId: 'ana', papel: 'adulto', nivel: 'aal2', agora: AGORA }

const pedido = (o: Partial<PedidoDoDono> = {}): PedidoDoDono => ({
  id: ID, userId: 'ana', casaId: 'casa', acao: 'criar', titulo: 'Dentista', dia: '2026-12-18', horaInicio: '14:00', horaFim: '15:00', local: 'Clínica', compromissoId: null, valor: null, grupo: null, sub: null, nota: null,
  criadoEm: '2026-12-12T14:00:00Z', expiraEm: '2026-12-13T14:00:00Z', decisao: null, ...o,
})
const excluir = (o: Partial<PedidoDoDono> = {}) => pedido({ acao: 'excluir', titulo: null, dia: null, horaInicio: null, horaFim: null, local: null, compromissoId: ALVO, ...o })
const doMuse: CompromissoVisto = { titulo: 'Reunião', dia: '2026-12-20', horaInicio: '09:30', horaFim: null, local: null, origem: 'muse' }

function decisoes(p: PedidoDoDono | null = pedido(), c: CompromissoVisto | null = doMuse, o: Partial<DecisoesRepo> = {}): DecisoesRepo & { marcar: ReturnType<typeof vi.fn>; desfazer: ReturnType<typeof vi.fn> } {
  return {
    pendentes: vi.fn(async () => (p ? [p] : [])),
    porId: vi.fn(async () => p),
    marcar: vi.fn(async () => true),
    desfazer: vi.fn(async () => {}),
    compromisso: vi.fn(async () => c),
    apagarAntigos: vi.fn(async () => {}),
    ...o,
  } as never
}

// Repositório de contas a pagar falso: só o que o pedido de conta usa (casa da sessão e criar a conta).
function contas(o: Partial<ContasAPagarRepo> = {}): ContasAPagarRepo & { criar: ReturnType<typeof vi.fn> } {
  return { obterCasaId: async () => 'casa', criar: vi.fn(async () => 'conta-1'), ...o } as never
}

const MEMBROS = [
  { userId: 'ana', nome: 'Ana', papel: 'adulto' as const },
  { userId: 'leo', nome: 'Léo', papel: 'filho' as const },
]
function agenda(o: Partial<AgendaRepo> = {}): AgendaRepo & { criar: ReturnType<typeof vi.fn>; apagar: ReturnType<typeof vi.fn> } {
  return {
    contexto: async () => ({ casaId: 'casa', papel: 'adulto' as const }),
    membros: async () => MEMBROS,
    criar: vi.fn(async () => {}),
    responder: vi.fn(async () => true),
    compromissoDaCasa: async () => true,
    apagar: vi.fn(async () => {}),
    compromisso: async () => null,
    editar: vi.fn(async () => {}),
    ...o,
  } as never
}

describe('pedido de gasto ainda sem confirmação (PR 3)', () => {
  it('confirmar devolve erro, não marca o pedido e não cria nada; recusar continua valendo', async () => {
    const d = decisoes(pedido({ acao: 'gasto', titulo: 'Pipoca', dia: '2026-12-11', horaInicio: null, horaFim: null, local: null, valor: 42.9, grupo: 'Lazer', sub: null }))
    const a = agenda()
    const c = contas()
    expect(await confirmarPedidoDoMuse(d, a, c, DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_GASTO_EM_BREVE })
    expect(d.marcar).not.toHaveBeenCalled()
    expect(c.criar).not.toHaveBeenCalled()
    expect(await recusarPedidoDoMuse(d, DONO, ID)).toEqual({ ok: true })
  })
})

describe('listarPedidosDoMuse', () => {
  it('só adulto com código vê; os outros recebem o aviso', async () => {
    for (const q of [{ ...DONO, papel: 'filho' as const }, { ...DONO, nivel: 'aal1' as const }, { ...DONO, papel: null }]) {
      expect(await listarPedidosDoMuse(decisoes(), q)).toEqual({ ok: false, erro: ERRO_DECISAO_SEM_PERMISSAO })
    }
  })
  it('lista o texto da tela, inclusive o compromisso de um pedido de excluir', async () => {
    const r = await listarPedidosDoMuse(decisoes(excluir()), DONO)
    expect(r).toMatchObject({ ok: true, pedidos: [{ acao: 'excluir', titulo: 'Reunião', podeConfirmar: true }] })
  })
  it('falha ao ler o compromisso não derruba a lista: o pedido só permite recusar', async () => {
    const r = await listarPedidosDoMuse(decisoes(excluir(), doMuse, { compromisso: vi.fn(async () => { throw new Error('rede') }) }), DONO)
    expect(r).toMatchObject({ ok: true, pedidos: [{ podeConfirmar: false }] })
  })
})

describe('recusarPedidoDoMuse', () => {
  it('grava "recusado" e não cria nem apaga nada', async () => {
    const d = decisoes()
    expect(await recusarPedidoDoMuse(d, DONO, ID)).toEqual({ ok: true })
    expect(d.marcar).toHaveBeenCalledWith(ID, 'ana', 'recusado', AGORA)
  })
  it('recusa id estranho, pedido que não é do dono, vencido e já decidido', async () => {
    expect(await recusarPedidoDoMuse(decisoes(), DONO, 'xx')).toEqual({ ok: false, erro: ERRO_DECISAO_NAO_ACHEI })
    expect(await recusarPedidoDoMuse(decisoes(null), DONO, ID)).toEqual({ ok: false, erro: ERRO_DECISAO_NAO_ACHEI })
    expect(await recusarPedidoDoMuse(decisoes(pedido({ expiraEm: '2026-12-12T14:59:00Z' })), DONO, ID)).toEqual({ ok: false, erro: ERRO_DECISAO_VENCEU })
    expect(await recusarPedidoDoMuse(decisoes(pedido({ decisao: 'confirmado' })), DONO, ID)).toEqual({ ok: false, erro: ERRO_DECISAO_JA_DECIDIDO })
  })
  it('se outro toque chegou primeiro, devolve "já decidido"', async () => {
    const d = decisoes(pedido(), doMuse, { marcar: vi.fn(async () => false) })
    expect(await recusarPedidoDoMuse(d, DONO, ID)).toEqual({ ok: false, erro: ERRO_DECISAO_JA_DECIDIDO })
  })
  it('filho, tablet e sessão sem código nunca decidem', async () => {
    const d = decisoes()
    expect((await recusarPedidoDoMuse(d, { ...DONO, papel: 'filho' }, ID)).ok).toBe(false)
    expect((await recusarPedidoDoMuse(d, { ...DONO, nivel: 'aal1' }, ID)).ok).toBe(false)
    expect(d.marcar).not.toHaveBeenCalled()
  })
})

describe('confirmarPedidoDoMuse — criar', () => {
  it('cria o compromisso como o dono, para a família toda, sem repetição, com origem "muse"', async () => {
    const d = decisoes()
    const a = agenda()
    expect(await confirmarPedidoDoMuse(d, a, contas(), DONO, ID, HOJE)).toEqual({ ok: true })
    expect(d.marcar).toHaveBeenCalledWith(ID, 'ana', 'confirmado', AGORA)
    expect(a.criar).toHaveBeenCalledWith(
      'casa', 'ana',
      expect.objectContaining({ titulo: 'Dentista', dia: '2026-12-18', horaInicio: '14:00', horaFim: '15:00', local: 'Clínica', repete: 'nao', soAdultos: false, paraTodos: true }),
      ['ana', 'leo'], 'muse',
    )
  })
  it('avisa os convidados na hora, menos o dono, com o texto do convite', async () => {
    const avisar = vi.fn(async () => {})
    expect(await confirmarPedidoDoMuse(decisoes(), agenda(), contas(), DONO, ID, HOJE, avisar)).toEqual({ ok: true })
    expect(avisar).toHaveBeenCalledTimes(1)
    expect(avisar).toHaveBeenCalledWith(['leo'], expect.objectContaining({ corpo: 'Convite: Dentista, 18/12 14h', url: '/quadro' }))
  })
  it('sem avisador, ninguém é avisado (o padrão não quebra nada)', async () => {
    const a = agenda()
    expect(await confirmarPedidoDoMuse(decisoes(), a, contas(), DONO, ID, HOJE)).toEqual({ ok: true })
    expect(a.criar).toHaveBeenCalledTimes(1)
  })
  it('pedido recusado pela validação ou compromisso que falhou ao criar não avisa ninguém', async () => {
    const avisar = vi.fn(async () => {})
    await confirmarPedidoDoMuse(decisoes(pedido({ dia: '2026-12-01' })), agenda(), contas(), DONO, ID, HOJE, avisar)
    await confirmarPedidoDoMuse(decisoes(), agenda({ criar: vi.fn(async () => { throw new Error('banco') }) }), contas(), DONO, ID, HOJE, avisar)
    expect(avisar).not.toHaveBeenCalled()
  })
  it('dia que já passou: não grava decisão nem cria', async () => {
    const d = decisoes(pedido({ dia: '2026-12-01' }))
    const a = agenda()
    const r = await confirmarPedidoDoMuse(d, a, contas(), DONO, ID, HOJE)
    expect(r.ok).toBe(false)
    expect(d.marcar).not.toHaveBeenCalled()
    expect(a.criar).not.toHaveBeenCalled()
  })
  it('dado estragado no banco (título vazio) não vira compromisso', async () => {
    const d = decisoes(pedido({ titulo: '' }))
    const a = agenda()
    expect((await confirmarPedidoDoMuse(d, a, contas(), DONO, ID, HOJE)).ok).toBe(false)
    expect(a.criar).not.toHaveBeenCalled()
  })
  it('pedido de outra casa (a pessoa saiu da família) não é confirmado', async () => {
    const a = agenda({ contexto: async () => ({ casaId: 'outra', papel: 'adulto' }) })
    expect(await confirmarPedidoDoMuse(decisoes(), a, contas(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_OUTRA_CASA })
    expect(a.criar).not.toHaveBeenCalled()
  })
  it('sem acesso ao Quadro: recusa', async () => {
    const a = agenda({ contexto: async () => null })
    expect(await confirmarPedidoDoMuse(decisoes(), a, contas(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_SEM_PERMISSAO })
  })
  it('duplo toque: só um chamado cria', async () => {
    const d = decisoes(pedido(), doMuse, { marcar: vi.fn(async () => false) })
    const a = agenda()
    expect(await confirmarPedidoDoMuse(d, a, contas(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_JA_DECIDIDO })
    expect(a.criar).not.toHaveBeenCalled()
  })
  it('se criar falha, o pedido volta a pendente para tentar de novo', async () => {
    const d = decisoes()
    const a = agenda({ criar: vi.fn(async () => { throw new Error('banco') }) })
    const r = await confirmarPedidoDoMuse(d, a, contas(), DONO, ID, HOJE)
    expect(r.ok).toBe(false)
    expect(d.desfazer).toHaveBeenCalledWith(ID, 'ana')
  })
  it('se o Quadro recusar (ex.: sem permissão), o pedido volta a pendente e o erro aparece', async () => {
    const d = decisoes()
    const a = agenda({ contexto: vi.fn().mockResolvedValueOnce({ casaId: 'casa', papel: 'adulto' }).mockResolvedValueOnce({ casaId: 'casa', papel: 'filho' }) })
    const r = await confirmarPedidoDoMuse(d, a, contas(), DONO, ID, HOJE)
    expect(r.ok).toBe(false)
    expect(d.desfazer).toHaveBeenCalledWith(ID, 'ana')
  })
  it('pedido vencido ou de outra pessoa não cria nada', async () => {
    const a = agenda()
    expect(await confirmarPedidoDoMuse(decisoes(pedido({ expiraEm: '2026-12-12T10:00:00Z' })), a, contas(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_VENCEU })
    expect(await confirmarPedidoDoMuse(decisoes(null), a, contas(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_NAO_ACHEI })
    expect((await confirmarPedidoDoMuse(decisoes(), a, contas(), { ...DONO, papel: 'filho' }, ID, HOJE)).ok).toBe(false)
    expect(a.criar).not.toHaveBeenCalled()
  })
})

describe('confirmarPedidoDoMuse — excluir', () => {
  it('apaga o compromisso criado pelo Muse', async () => {
    const d = decisoes(excluir())
    const a = agenda({ compromissoDaCasa: async () => true })
    expect(await confirmarPedidoDoMuse(d, a, contas(), DONO, ID, HOJE)).toEqual({ ok: true })
    expect(a.apagar).toHaveBeenCalledWith('casa', ALVO)
  })
  it('nunca apaga compromisso criado no app, nem um que já não existe', async () => {
    const a = agenda()
    for (const alvo of [{ ...doMuse, origem: null }, null]) {
      const d = decisoes(excluir(), alvo as CompromissoVisto | null)
      expect(await confirmarPedidoDoMuse(d, a, contas(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_SUMIU })
      expect(d.marcar).not.toHaveBeenCalled()
    }
    expect(a.apagar).not.toHaveBeenCalled()
  })
  it('se apagar falha, o pedido volta a pendente', async () => {
    const d = decisoes(excluir())
    const a = agenda({ apagar: vi.fn(async () => { throw new Error('banco') }) })
    expect((await confirmarPedidoDoMuse(d, a, contas(), DONO, ID, HOJE)).ok).toBe(false)
    expect(d.desfazer).toHaveBeenCalled()
  })
})

const conta = (o: Partial<PedidoDoDono> = {}) => pedido({ acao: 'conta', titulo: 'Ingresso cinema', dia: '2026-12-18', horaInicio: null, horaFim: null, local: null, valor: 80, grupo: 'Lazer', sub: 'Cinema', ...o })

describe('confirmarPedidoDoMuse — conta', () => {
  it('cria a conta avulsa na casa do pedido, com a sessão do dono, e marca como confirmado', async () => {
    const d = decisoes(conta())
    const c = contas()
    expect(await confirmarPedidoDoMuse(d, agenda(), c, DONO, ID, HOJE)).toEqual({ ok: true })
    expect(d.marcar).toHaveBeenCalledWith(ID, 'ana', 'confirmado', AGORA)
    expect(c.criar).toHaveBeenCalledTimes(1)
    expect(c.criar).toHaveBeenCalledWith('casa', expect.objectContaining({ nome: 'Ingresso cinema', grupo: 'Lazer', sub: 'Cinema', recorrencia: 'avulsa', dataAvulsa: '2026-12-18', valorEstimado: 80, noCartao: false, transacaoOrigemId: null }))
  })
  it('a conta nasce solta: não cria compromisso nem pagamento', async () => {
    const a = agenda()
    const c = contas({ salvarPagamento: vi.fn() })
    await confirmarPedidoDoMuse(decisoes(conta()), a, c, DONO, ID, HOJE)
    expect(a.criar).not.toHaveBeenCalled()
    expect(c.salvarPagamento).not.toHaveBeenCalled()
  })
  it('vencimento que passou: não grava decisão nem cria', async () => {
    const d = decisoes(conta({ dia: '2026-12-01' }))
    const c = contas()
    const r = await confirmarPedidoDoMuse(d, agenda(), c, DONO, ID, HOJE)
    expect(r.ok).toBe(false)
    expect(d.marcar).not.toHaveBeenCalled()
    expect(c.criar).not.toHaveBeenCalled()
  })
  it('dado estragado no banco (valor nulo, nome vazio, sem categoria) não vira conta', async () => {
    for (const estragado of [{ valor: null }, { titulo: '' }, { grupo: null }, { valor: -3 }]) {
      const d = decisoes(conta(estragado))
      const c = contas()
      expect((await confirmarPedidoDoMuse(d, agenda(), c, DONO, ID, HOJE)).ok).toBe(false)
      expect(d.marcar).not.toHaveBeenCalled()
      expect(c.criar).not.toHaveBeenCalled()
    }
  })
  it('sessão que enxerga outra casa que a do pedido não cria nada', async () => {
    const d = decisoes(conta())
    const c = contas({ obterCasaId: async () => 'outra' })
    expect(await confirmarPedidoDoMuse(d, agenda(), c, DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_OUTRA_CASA })
    expect(d.marcar).not.toHaveBeenCalled()
    expect(c.criar).not.toHaveBeenCalled()
  })
  it('sem acesso às contas (sem segundo fator): recusa e não cria', async () => {
    const d = decisoes(conta())
    const c = contas({ obterCasaId: async () => null })
    expect(await confirmarPedidoDoMuse(d, agenda(), c, DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_SEM_PERMISSAO })
    expect(c.criar).not.toHaveBeenCalled()
  })
  it('só o dono, adulto, com segundo fator, decide (filho e quem não é o dono não criam conta)', async () => {
    const c = contas()
    expect((await confirmarPedidoDoMuse(decisoes(conta()), agenda(), c, { ...DONO, papel: 'filho' }, ID, HOJE)).ok).toBe(false)
    expect((await confirmarPedidoDoMuse(decisoes(conta()), agenda(), c, { ...DONO, nivel: 'aal1' }, ID, HOJE)).ok).toBe(false)
    expect((await confirmarPedidoDoMuse(decisoes(conta({ userId: 'outra-pessoa' })), agenda(), c, DONO, ID, HOJE)).ok).toBe(false)
    expect(c.criar).not.toHaveBeenCalled()
  })
  it('pedido vencido ou já decidido não cria conta', async () => {
    const c = contas()
    expect(await confirmarPedidoDoMuse(decisoes(conta({ expiraEm: '2026-12-12T10:00:00Z' })), agenda(), c, DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_VENCEU })
    expect(await confirmarPedidoDoMuse(decisoes(conta({ decisao: 'confirmado' })), agenda(), c, DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_JA_DECIDIDO })
    expect(c.criar).not.toHaveBeenCalled()
  })
  it('se outro chamado confirmou primeiro, não cria de novo', async () => {
    const c = contas()
    const d = decisoes(conta(), null, { marcar: vi.fn(async () => false) })
    expect(await confirmarPedidoDoMuse(d, agenda(), c, DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_JA_DECIDIDO })
    expect(c.criar).not.toHaveBeenCalled()
  })
  it('se criar a conta falha, o pedido volta a pendente para tentar de novo', async () => {
    const d = decisoes(conta())
    const c = contas({ criar: vi.fn(async () => { throw new Error('banco fora') }) })
    const r = await confirmarPedidoDoMuse(d, agenda(), c, DONO, ID, HOJE)
    expect(r.ok).toBe(false)
    expect(d.desfazer).toHaveBeenCalledWith(ID, 'ana')
  })
  it('recusar um pedido de conta não cria nada', async () => {
    const d = decisoes(conta())
    expect(await recusarPedidoDoMuse(d, DONO, ID)).toEqual({ ok: true })
    expect(d.marcar).toHaveBeenCalledWith(ID, 'ana', 'recusado', AGORA)
  })
})

describe('pedidosPendentesDoDono — conta', () => {
  it('lista o pedido de conta já com o texto da tela, sem ler compromisso', async () => {
    const d = decisoes(conta())
    const r = await listarPedidosDoMuse(d, DONO)
    expect(r).toMatchObject({ ok: true, pedidos: [{ acao: 'conta', rotulo: 'Criar conta a pagar', titulo: 'Ingresso cinema', detalhe: 'R$ 80,00 · Lazer › Cinema' }] })
    expect(d.compromisso).not.toHaveBeenCalled()
  })
})

describe('limparPedidosAntigos', () => {
  it('apaga os decididos ou vencidos há mais de 30 dias do dono', async () => {
    const d = decisoes()
    await limparPedidosAntigos(d, 'ana', AGORA)
    expect(d.apagarAntigos).toHaveBeenCalledWith('ana', '2026-11-12T15:00:00.000Z')
  })
  it('falha na limpeza nunca derruba a tela', async () => {
    const d = decisoes(pedido(), doMuse, { apagarAntigos: vi.fn(async () => { throw new Error('banco') }) })
    await expect(limparPedidosAntigos(d, 'ana', AGORA)).resolves.toBeUndefined()
  })
})
