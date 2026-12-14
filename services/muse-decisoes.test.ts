import { describe, expect, it, vi } from 'vitest'
import type { CompromissoVisto, PedidoDoDono } from '@/lib/muse/pedidos-dono'
import {
  ERRO_DECISAO_JA_DECIDIDO, ERRO_DECISAO_NAO_ACHEI, ERRO_DECISAO_OUTRA_CASA, ERRO_DECISAO_SEM_PERMISSAO, ERRO_DECISAO_SUMIU, ERRO_DECISAO_VEICULO_EM_BREVE, ERRO_DECISAO_VENCEU,
  confirmarPedidoDoMuse, limparPedidosAntigos, listarPedidosDoMuse, pedidosPendentesDoDono, recusarPedidoDoMuse, type DecisoesRepo, type QuemDecide,
} from './muse-decisoes'
import type { ContasAPagarRepo } from './contas-a-pagar'
import type { ManualRepo } from './manual'
import type { AgendaRepo } from './quadro-agenda'
import type { CustosRepo } from './quadro-custos'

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
  return { obterCasaId: async () => 'casa', criar: vi.fn(async () => 'conta-1'), contaDinheiro: vi.fn(async () => 'conta-dinheiro'), ...o } as never
}

type ManualFalso = ManualRepo & { criarLancamento: ReturnType<typeof vi.fn>; salvarRegraTransacao: ReturnType<typeof vi.fn>; apagarRegraTransacao: ReturnType<typeof vi.fn>; salvarNota: ReturnType<typeof vi.fn>; removerNota: ReturnType<typeof vi.fn> }
// Repositório de lançamentos manuais falso: só o que o pedido de gasto usa.
function manual(o: Partial<ManualRepo> = {}): ManualFalso {
  return {
    obterCasaId: async () => 'casa',
    conta: async () => ({ tipo: 'BANK' as const, manual: true }),
    criarLancamento: vi.fn(async () => 'lanc-1'),
    salvarRegraTransacao: vi.fn(async () => {}),
    apagarRegraTransacao: vi.fn(async () => {}),
    salvarNota: vi.fn(async () => {}),
    removerNota: vi.fn(async () => {}),
    ...o,
  } as never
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

describe('confirmarPedidoDoMuse: gasto', () => {
  const CONTA_ID = '44444444-4444-4444-8444-444444444444'
  const gasto = (o: Partial<PedidoDoDono> = {}): PedidoDoDono => pedido({ acao: 'gasto', titulo: 'Pipoca no cinema', dia: '2026-12-11', horaInicio: null, horaFim: null, local: null, valor: 42.9, grupo: 'Lazer', sub: 'Cinema', nota: 'Com as crianças', ...o })
  const contasComConta = (o: Partial<ContasAPagarRepo> = {}) => contas({ contaDinheiro: vi.fn(async () => CONTA_ID), ...o })

  it('cria o gasto manual na conta de dinheiro da família, com categoria, sub e nota, e marca o pedido como confirmado', async () => {
    const d = decisoes(gasto())
    const c = contasComConta()
    const m = manual()
    expect(await confirmarPedidoDoMuse(d, agenda(), c, m, DONO, ID, HOJE)).toEqual({ ok: true })
    expect(c.contaDinheiro).toHaveBeenCalledWith('casa', null)
    expect(m.criarLancamento).toHaveBeenCalledTimes(1)
    expect(m.criarLancamento).toHaveBeenCalledWith('casa', { contaId: CONTA_ID, descricao: 'Pipoca no cinema', valor: -42.9, tipo: 'DEBIT', dataISO: '2026-12-11T12:00:00-03:00' })
    expect(m.salvarRegraTransacao).toHaveBeenCalledWith('casa', 'lanc-1', 'Lazer', 'Cinema')
    expect(m.salvarNota).toHaveBeenCalledWith('casa', 'lanc-1', 'Com as crianças')
    expect(d.marcar).toHaveBeenCalledWith(ID, 'ana', 'confirmado', AGORA)
  })
  it('gasto sem categoria entra em Outros e sem nota; não cria compromisso nem conta a pagar', async () => {
    const d = decisoes(gasto({ grupo: null, sub: null, nota: null }))
    const a = agenda()
    const c = contasComConta()
    const m = manual()
    expect(await confirmarPedidoDoMuse(d, a, c, m, DONO, ID, HOJE)).toEqual({ ok: true })
    expect(m.apagarRegraTransacao).toHaveBeenCalledWith('lanc-1')
    expect(m.salvarRegraTransacao).not.toHaveBeenCalled()
    expect(m.removerNota).toHaveBeenCalledWith('lanc-1')
    expect(a.criar).not.toHaveBeenCalled()
    expect(c.criar).not.toHaveBeenCalled()
  })
  it('confere o pedido de novo: valor, data futura ou de mais de 8 dias (24 h de validade) = recusa sem marcar nem criar', async () => {
    for (const ruim of [{ valor: null }, { valor: -3 }, { dia: '2026-12-13' }, { dia: '2026-12-03' }, { titulo: null }]) {
      const d = decisoes(gasto(ruim))
      const m = manual()
      const r = await confirmarPedidoDoMuse(d, agenda(), contasComConta(), m, DONO, ID, HOJE)
      expect(r.ok).toBe(false)
      expect(d.marcar).not.toHaveBeenCalled()
      expect(m.criarLancamento).not.toHaveBeenCalled()
    }
  })
  it('data de 8 dias atrás ainda vale ao confirmar (o pedido pode ter 24 h)', async () => {
    expect(await confirmarPedidoDoMuse(decisoes(gasto({ dia: '2026-12-04' })), agenda(), contasComConta(), manual(), DONO, ID, HOJE)).toEqual({ ok: true })
  })
  it('só cria na casa do pedido: outra casa ou sem sessão = recusa sem marcar nem criar', async () => {
    const d1 = decisoes(gasto())
    const m1 = manual({ obterCasaId: async () => 'outra' })
    expect(await confirmarPedidoDoMuse(d1, agenda(), contasComConta(), m1, DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_OUTRA_CASA })
    const d2 = decisoes(gasto())
    const m2 = manual({ obterCasaId: async () => null })
    expect(await confirmarPedidoDoMuse(d2, agenda(), contasComConta(), m2, DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_SEM_PERMISSAO })
    for (const d of [d1, d2]) expect(d.marcar).not.toHaveBeenCalled()
    expect(m1.criarLancamento).not.toHaveBeenCalled()
  })
  it('só o dono, adulto com código: filho, nível 1 ou outra pessoa = recusa; vencido e já decidido também', async () => {
    const m = manual()
    expect((await confirmarPedidoDoMuse(decisoes(gasto()), agenda(), contasComConta(), m, { ...DONO, papel: 'filho' }, ID, HOJE)).ok).toBe(false)
    expect((await confirmarPedidoDoMuse(decisoes(gasto()), agenda(), contasComConta(), m, { ...DONO, nivel: 'aal1' }, ID, HOJE)).ok).toBe(false)
    expect((await confirmarPedidoDoMuse(decisoes(gasto({ userId: 'outra-pessoa' })), agenda(), contasComConta(), m, DONO, ID, HOJE)).ok).toBe(false)
    expect(await confirmarPedidoDoMuse(decisoes(gasto({ expiraEm: '2026-12-12T10:00:00Z' })), agenda(), contasComConta(), m, DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_VENCEU })
    expect(await confirmarPedidoDoMuse(decisoes(gasto({ decisao: 'confirmado' })), agenda(), contasComConta(), m, DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_JA_DECIDIDO })
    expect(m.criarLancamento).not.toHaveBeenCalled()
  })
  it('só um chamado ganha: se o pedido já foi decidido por outro, nada é criado', async () => {
    const d = decisoes(gasto(), null, { marcar: vi.fn(async () => false) })
    const m = manual()
    expect(await confirmarPedidoDoMuse(d, agenda(), contasComConta(), m, DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_JA_DECIDIDO })
    expect(m.criarLancamento).not.toHaveBeenCalled()
  })
  it('falha ao criar o gasto devolve o pedido a pendente (para tentar de novo)', async () => {
    const d = decisoes(gasto())
    const m = manual({ criarLancamento: vi.fn(async () => { throw new Error('banco') }) } as never)
    const r = await confirmarPedidoDoMuse(d, agenda(), contasComConta(), m, DONO, ID, HOJE)
    expect(r.ok).toBe(false)
    expect(d.desfazer).toHaveBeenCalledWith(ID, 'ana')
  })
  it('recusar continua valendo e não cria nada', async () => {
    const d = decisoes(gasto())
    const m = manual()
    expect(await recusarPedidoDoMuse(d, DONO, ID)).toEqual({ ok: true })
    expect(m.criarLancamento).not.toHaveBeenCalled()
  })
})

describe('pedidosPendentesDoDono: aviso de gasto que parece já lançado', () => {
  const gasto = (o: Partial<PedidoDoDono> = {}): PedidoDoDono => pedido({ acao: 'gasto', titulo: 'Pipoca no cinema', dia: '2026-12-11', horaInicio: null, horaFim: null, local: null, valor: 42.9, grupo: 'Lazer', sub: null, ...o })
  it('avisa quando há gasto de mesmo valor até 3 dias de diferença; só avisa, o pedido segue confirmável', async () => {
    const proximos = vi.fn(async () => [{ valor: -42.9, dia: '2026-12-09' }])
    const [t] = await pedidosPendentesDoDono(decisoes(gasto()), 'ana', AGORA, { proximos })
    expect(proximos).toHaveBeenCalledWith('casa', '2026-12-08', '2026-12-14')
    expect(t.alerta).toMatch(/Parece já lançado/)
    expect(t.podeConfirmar).toBe(true)
  })
  it('sem gasto parecido, sem repositório ou com falha de leitura: sem alerta (nunca derruba a tela)', async () => {
    expect((await pedidosPendentesDoDono(decisoes(gasto()), 'ana', AGORA, { proximos: async () => [{ valor: 10, dia: '2026-12-11' }] }))[0].alerta).toBeNull()
    expect((await pedidosPendentesDoDono(decisoes(gasto()), 'ana', AGORA))[0].alerta).toBeNull()
    expect((await pedidosPendentesDoDono(decisoes(gasto()), 'ana', AGORA, { proximos: async () => { throw new Error('banco') } }))[0].alerta).toBeNull()
  })
  it('só consulta gastos para pedido de gasto', async () => {
    const proximos = vi.fn(async () => [])
    await pedidosPendentesDoDono(decisoes(pedido()), 'ana', AGORA, { proximos })
    expect(proximos).not.toHaveBeenCalled()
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
    expect(await confirmarPedidoDoMuse(d, a, contas(), manual(), DONO, ID, HOJE)).toEqual({ ok: true })
    expect(d.marcar).toHaveBeenCalledWith(ID, 'ana', 'confirmado', AGORA)
    expect(a.criar).toHaveBeenCalledWith(
      'casa', 'ana',
      expect.objectContaining({ titulo: 'Dentista', dia: '2026-12-18', horaInicio: '14:00', horaFim: '15:00', local: 'Clínica', repete: 'nao', soAdultos: false, paraTodos: true }),
      ['ana', 'leo'], 'muse',
    )
  })
  it('avisa os convidados na hora, menos o dono, com o texto do convite', async () => {
    const avisar = vi.fn(async () => {})
    expect(await confirmarPedidoDoMuse(decisoes(), agenda(), contas(), manual(), DONO, ID, HOJE, avisar)).toEqual({ ok: true })
    expect(avisar).toHaveBeenCalledTimes(1)
    expect(avisar).toHaveBeenCalledWith(['leo'], expect.objectContaining({ corpo: 'Convite: Dentista, 18/12 14h', url: '/quadro' }))
  })
  it('sem avisador, ninguém é avisado (o padrão não quebra nada)', async () => {
    const a = agenda()
    expect(await confirmarPedidoDoMuse(decisoes(), a, contas(), manual(), DONO, ID, HOJE)).toEqual({ ok: true })
    expect(a.criar).toHaveBeenCalledTimes(1)
  })
  it('pedido recusado pela validação ou compromisso que falhou ao criar não avisa ninguém', async () => {
    const avisar = vi.fn(async () => {})
    await confirmarPedidoDoMuse(decisoes(pedido({ dia: '2026-12-01' })), agenda(), contas(), manual(), DONO, ID, HOJE, avisar)
    await confirmarPedidoDoMuse(decisoes(), agenda({ criar: vi.fn(async () => { throw new Error('banco') }) }), contas(), manual(), DONO, ID, HOJE, avisar)
    expect(avisar).not.toHaveBeenCalled()
  })
  it('dia que já passou: não grava decisão nem cria', async () => {
    const d = decisoes(pedido({ dia: '2026-12-01' }))
    const a = agenda()
    const r = await confirmarPedidoDoMuse(d, a, contas(), manual(), DONO, ID, HOJE)
    expect(r.ok).toBe(false)
    expect(d.marcar).not.toHaveBeenCalled()
    expect(a.criar).not.toHaveBeenCalled()
  })
  it('dado estragado no banco (título vazio) não vira compromisso', async () => {
    const d = decisoes(pedido({ titulo: '' }))
    const a = agenda()
    expect((await confirmarPedidoDoMuse(d, a, contas(), manual(), DONO, ID, HOJE)).ok).toBe(false)
    expect(a.criar).not.toHaveBeenCalled()
  })
  it('pedido de outra casa (a pessoa saiu da família) não é confirmado', async () => {
    const a = agenda({ contexto: async () => ({ casaId: 'outra', papel: 'adulto' }) })
    expect(await confirmarPedidoDoMuse(decisoes(), a, contas(), manual(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_OUTRA_CASA })
    expect(a.criar).not.toHaveBeenCalled()
  })
  it('sem acesso ao Quadro: recusa', async () => {
    const a = agenda({ contexto: async () => null })
    expect(await confirmarPedidoDoMuse(decisoes(), a, contas(), manual(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_SEM_PERMISSAO })
  })
  it('duplo toque: só um chamado cria', async () => {
    const d = decisoes(pedido(), doMuse, { marcar: vi.fn(async () => false) })
    const a = agenda()
    expect(await confirmarPedidoDoMuse(d, a, contas(), manual(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_JA_DECIDIDO })
    expect(a.criar).not.toHaveBeenCalled()
  })
  it('se criar falha, o pedido volta a pendente para tentar de novo', async () => {
    const d = decisoes()
    const a = agenda({ criar: vi.fn(async () => { throw new Error('banco') }) })
    const r = await confirmarPedidoDoMuse(d, a, contas(), manual(), DONO, ID, HOJE)
    expect(r.ok).toBe(false)
    expect(d.desfazer).toHaveBeenCalledWith(ID, 'ana')
  })
  it('se o Quadro recusar (ex.: sem permissão), o pedido volta a pendente e o erro aparece', async () => {
    const d = decisoes()
    const a = agenda({ contexto: vi.fn().mockResolvedValueOnce({ casaId: 'casa', papel: 'adulto' }).mockResolvedValueOnce({ casaId: 'casa', papel: 'filho' }) })
    const r = await confirmarPedidoDoMuse(d, a, contas(), manual(), DONO, ID, HOJE)
    expect(r.ok).toBe(false)
    expect(d.desfazer).toHaveBeenCalledWith(ID, 'ana')
  })
  it('pedido vencido ou de outra pessoa não cria nada', async () => {
    const a = agenda()
    expect(await confirmarPedidoDoMuse(decisoes(pedido({ expiraEm: '2026-12-12T10:00:00Z' })), a, contas(), manual(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_VENCEU })
    expect(await confirmarPedidoDoMuse(decisoes(null), a, contas(), manual(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_NAO_ACHEI })
    expect((await confirmarPedidoDoMuse(decisoes(), a, contas(), manual(), { ...DONO, papel: 'filho' }, ID, HOJE)).ok).toBe(false)
    expect(a.criar).not.toHaveBeenCalled()
  })
})

describe('confirmarPedidoDoMuse — excluir', () => {
  it('apaga o compromisso criado pelo Muse', async () => {
    const d = decisoes(excluir())
    const a = agenda({ compromissoDaCasa: async () => true })
    expect(await confirmarPedidoDoMuse(d, a, contas(), manual(), DONO, ID, HOJE)).toEqual({ ok: true })
    expect(a.apagar).toHaveBeenCalledWith('casa', ALVO)
  })
  it('nunca apaga compromisso criado no app, nem um que já não existe', async () => {
    const a = agenda()
    for (const alvo of [{ ...doMuse, origem: null }, null]) {
      const d = decisoes(excluir(), alvo as CompromissoVisto | null)
      expect(await confirmarPedidoDoMuse(d, a, contas(), manual(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_SUMIU })
      expect(d.marcar).not.toHaveBeenCalled()
    }
    expect(a.apagar).not.toHaveBeenCalled()
  })
  it('se apagar falha, o pedido volta a pendente', async () => {
    const d = decisoes(excluir())
    const a = agenda({ apagar: vi.fn(async () => { throw new Error('banco') }) })
    expect((await confirmarPedidoDoMuse(d, a, contas(), manual(), DONO, ID, HOJE)).ok).toBe(false)
    expect(d.desfazer).toHaveBeenCalled()
  })
})

const conta = (o: Partial<PedidoDoDono> = {}) => pedido({ acao: 'conta', titulo: 'Ingresso cinema', dia: '2026-12-18', horaInicio: null, horaFim: null, local: null, valor: 80, grupo: 'Lazer', sub: 'Cinema', ...o })

describe('confirmarPedidoDoMuse — conta', () => {
  it('cria a conta avulsa na casa do pedido, com a sessão do dono, e marca como confirmado', async () => {
    const d = decisoes(conta())
    const c = contas()
    expect(await confirmarPedidoDoMuse(d, agenda(), c, manual(), DONO, ID, HOJE)).toEqual({ ok: true })
    expect(d.marcar).toHaveBeenCalledWith(ID, 'ana', 'confirmado', AGORA)
    expect(c.criar).toHaveBeenCalledTimes(1)
    expect(c.criar).toHaveBeenCalledWith('casa', expect.objectContaining({ nome: 'Ingresso cinema', grupo: 'Lazer', sub: 'Cinema', recorrencia: 'avulsa', dataAvulsa: '2026-12-18', valorEstimado: 80, noCartao: false, transacaoOrigemId: null }))
  })
  it('a conta nasce solta: não cria compromisso nem pagamento', async () => {
    const a = agenda()
    const c = contas({ salvarPagamento: vi.fn() })
    await confirmarPedidoDoMuse(decisoes(conta()), a, c, manual(), DONO, ID, HOJE)
    expect(a.criar).not.toHaveBeenCalled()
    expect(c.salvarPagamento).not.toHaveBeenCalled()
  })
  it('vencimento que passou: não grava decisão nem cria', async () => {
    const d = decisoes(conta({ dia: '2026-12-01' }))
    const c = contas()
    const r = await confirmarPedidoDoMuse(d, agenda(), c, manual(), DONO, ID, HOJE)
    expect(r.ok).toBe(false)
    expect(d.marcar).not.toHaveBeenCalled()
    expect(c.criar).not.toHaveBeenCalled()
  })
  it('dado estragado no banco (valor nulo, nome vazio, sem categoria) não vira conta', async () => {
    for (const estragado of [{ valor: null }, { titulo: '' }, { grupo: null }, { valor: -3 }]) {
      const d = decisoes(conta(estragado))
      const c = contas()
      expect((await confirmarPedidoDoMuse(d, agenda(), c, manual(), DONO, ID, HOJE)).ok).toBe(false)
      expect(d.marcar).not.toHaveBeenCalled()
      expect(c.criar).not.toHaveBeenCalled()
    }
  })
  it('sessão que enxerga outra casa que a do pedido não cria nada', async () => {
    const d = decisoes(conta())
    const c = contas({ obterCasaId: async () => 'outra' })
    expect(await confirmarPedidoDoMuse(d, agenda(), c, manual(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_OUTRA_CASA })
    expect(d.marcar).not.toHaveBeenCalled()
    expect(c.criar).not.toHaveBeenCalled()
  })
  it('sem acesso às contas (sem segundo fator): recusa e não cria', async () => {
    const d = decisoes(conta())
    const c = contas({ obterCasaId: async () => null })
    expect(await confirmarPedidoDoMuse(d, agenda(), c, manual(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_SEM_PERMISSAO })
    expect(c.criar).not.toHaveBeenCalled()
  })
  it('só o dono, adulto, com segundo fator, decide (filho e quem não é o dono não criam conta)', async () => {
    const c = contas()
    expect((await confirmarPedidoDoMuse(decisoes(conta()), agenda(), c, manual(), { ...DONO, papel: 'filho' }, ID, HOJE)).ok).toBe(false)
    expect((await confirmarPedidoDoMuse(decisoes(conta()), agenda(), c, manual(), { ...DONO, nivel: 'aal1' }, ID, HOJE)).ok).toBe(false)
    expect((await confirmarPedidoDoMuse(decisoes(conta({ userId: 'outra-pessoa' })), agenda(), c, manual(), DONO, ID, HOJE)).ok).toBe(false)
    expect(c.criar).not.toHaveBeenCalled()
  })
  it('pedido vencido ou já decidido não cria conta', async () => {
    const c = contas()
    expect(await confirmarPedidoDoMuse(decisoes(conta({ expiraEm: '2026-12-12T10:00:00Z' })), agenda(), c, manual(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_VENCEU })
    expect(await confirmarPedidoDoMuse(decisoes(conta({ decisao: 'confirmado' })), agenda(), c, manual(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_JA_DECIDIDO })
    expect(c.criar).not.toHaveBeenCalled()
  })
  it('se outro chamado confirmou primeiro, não cria de novo', async () => {
    const c = contas()
    const d = decisoes(conta(), null, { marcar: vi.fn(async () => false) })
    expect(await confirmarPedidoDoMuse(d, agenda(), c, manual(), DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_JA_DECIDIDO })
    expect(c.criar).not.toHaveBeenCalled()
  })
  it('se criar a conta falha, o pedido volta a pendente para tentar de novo', async () => {
    const d = decisoes(conta())
    const c = contas({ criar: vi.fn(async () => { throw new Error('banco fora') }) })
    const r = await confirmarPedidoDoMuse(d, agenda(), c, manual(), DONO, ID, HOJE)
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

describe('confirmarPedidoDoMuse — plano com valor', () => {
  const CID = '44444444-4444-4444-8444-444444444444'
  const plano = (o: Partial<PedidoDoDono> = {}): PedidoDoDono => pedido({ acao: 'plano', titulo: 'Jantar de aniversário de casamento', dia: '2026-12-20', horaInicio: '20:00', horaFim: null, local: 'Restaurante', valor: 450, grupo: 'Lazer', ...o })
  const custos = (o: Partial<CustosRepo> = {}): CustosRepo & { gravar: ReturnType<typeof vi.fn>; remover: ReturnType<typeof vi.fn> } =>
    ({ contexto: async () => ({ casaId: 'casa', papel: 'adulto' as const }), categorias: async () => ['Lazer', 'Moradia'], compromissoDaCasa: async () => true, gravar: vi.fn(async () => {}), remover: vi.fn(async () => {}), ...o }) as never
  const comId = () => agenda({ criar: vi.fn(async () => CID) })
  const rodar = (d: DecisoesRepo, a: AgendaRepo, c: CustosRepo, quemVe: unknown) => confirmarPedidoDoMuse(d, a, contas(), manual(), DONO, ID, HOJE, undefined, { custos: c, quemVe })

  it('"só eu": cria o compromisso só de adultos com só o dono convidado e grava o custo; marca confirmado', async () => {
    const d = decisoes(plano())
    const a = comId()
    const c = custos()
    expect(await rodar(d, a, c, 'so_eu')).toEqual({ ok: true })
    expect(a.criar).toHaveBeenCalledTimes(1)
    const [casa, usuario, comp, convidados, origem] = a.criar.mock.calls[0]
    expect([casa, usuario, origem]).toEqual(['casa', 'ana', 'muse'])
    expect(comp).toMatchObject({ titulo: 'Jantar de aniversário de casamento', dia: '2026-12-20', soAdultos: true, repete: 'nao' })
    expect(convidados).toEqual(['ana'])
    expect(c.gravar).toHaveBeenCalledWith('casa', CID, 450, 'Lazer')
    expect(d.marcar).toHaveBeenCalledWith(ID, 'ana', 'confirmado', AGORA)
  })
  it('"os dois adultos": convida todos os adultos e nenhum filho', async () => {
    const a = agenda({ criar: vi.fn(async () => CID), membros: async () => [...MEMBROS, { userId: 'gih', nome: 'Gih', papel: 'adulto' as const }] })
    expect(await rodar(decisoes(plano()), a, custos(), 'adultos')).toEqual({ ok: true })
    expect([...a.criar.mock.calls[0][3]].sort()).toEqual(['ana', 'gih'])
  })
  it('escolha ausente ou estranha vira "só eu": o plano nunca aparece para o outro adulto por engano', async () => {
    for (const q of [undefined, 'todos', null, 7]) {
      const a = agenda({ criar: vi.fn(async () => CID), membros: async () => [...MEMBROS, { userId: 'gih', nome: 'Gih', papel: 'adulto' as const }] })
      expect(await rodar(decisoes(plano()), a, custos(), q)).toEqual({ ok: true })
      expect(a.criar.mock.calls[0][3]).toEqual(['ana'])
    }
  })
  it('sem a parte do plano (quem chama não passou custos) nada é criado', async () => {
    const d = decisoes(plano())
    const a = comId()
    const r = await confirmarPedidoDoMuse(d, a, contas(), manual(), DONO, ID, HOJE)
    expect(r.ok).toBe(false)
    expect(a.criar).not.toHaveBeenCalled()
    expect(d.marcar).not.toHaveBeenCalled()
  })
  it('se o custo falhar, o compromisso recém-criado é apagado e o pedido volta a pendente', async () => {
    const d = decisoes(plano())
    const a = comId()
    const c = custos({ gravar: vi.fn(async () => { throw new Error('banco') }) })
    const r = await rodar(d, a, c, 'adultos')
    expect(r.ok).toBe(false)
    expect(a.apagar).toHaveBeenCalledTimes(1)
    expect(d.desfazer).toHaveBeenCalledWith(ID, 'ana')
  })
  it('categoria que deixou de existir recusa o custo e desfaz o compromisso', async () => {
    const d = decisoes(plano())
    const a = comId()
    const r = await rodar(d, a, custos({ categorias: async () => ['Moradia'] }), 'so_eu')
    expect(r.ok).toBe(false)
    expect(a.apagar).toHaveBeenCalledTimes(1)
    expect(d.desfazer).toHaveBeenCalled()
  })
  it('pedido guardado com dia passado ou sem valor é recusado na confirmação, sem criar nada', async () => {
    for (const o of [{ dia: '2026-12-01' }, { valor: null }]) {
      const a = comId()
      expect((await rodar(decisoes(plano(o)), a, custos(), 'so_eu')).ok).toBe(false)
      expect(a.criar).not.toHaveBeenCalled()
    }
  })
  it('a lista mostra o plano com a escolha de quem vê e sem ler compromisso', async () => {
    const d = decisoes(plano())
    const r = await listarPedidosDoMuse(d, DONO)
    expect(r).toMatchObject({ ok: true, pedidos: [{ acao: 'plano', rotulo: 'Propor plano do casal', escolheQuemVe: true, detalhe: 'R$ 450,00 · Lazer' }] })
    expect(d.compromisso).not.toHaveBeenCalled()
  })
})

describe('pedidos de veículo nesta etapa: só dá para recusar', () => {
  const deVeiculo = (acao: 'km' | 'abastecimento' | 'servico' | 'vencimento') => pedido({ acao, titulo: null, dia: '2026-12-12', horaInicio: null, horaFim: null, local: null, veiculoId: 'v1', apelido: 'Moto', km: 1000 })
  for (const acao of ['km', 'abastecimento', 'servico', 'vencimento'] as const) {
    it(`confirmar "${acao}" devolve o aviso e não grava nada: o pedido continua pendente`, async () => {
      const d = decisoes(deVeiculo(acao))
      const a = agenda(), c = contas(), m = manual()
      expect(await confirmarPedidoDoMuse(d, a, c, m, DONO, ID, HOJE)).toEqual({ ok: false, erro: ERRO_DECISAO_VEICULO_EM_BREVE })
      expect(d.marcar).not.toHaveBeenCalled()
      expect(a.criar).not.toHaveBeenCalled()
      expect(c.criar).not.toHaveBeenCalled()
      expect(m.criarLancamento).not.toHaveBeenCalled()
    })
    it(`recusar "${acao}" funciona`, async () => {
      const d = decisoes(deVeiculo(acao))
      expect(await recusarPedidoDoMuse(d, DONO, ID)).toEqual({ ok: true })
      expect(d.marcar).toHaveBeenCalled()
    })
  }
})
