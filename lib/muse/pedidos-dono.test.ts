import { describe, expect, it } from 'vitest'
import { AVISO_GASTO_PARECIDO } from './gasto-pedidos'
import { AVISO_CONTA, AVISO_GASTO, AVISO_CRIAR, AVISO_EXCLUIR, AVISO_SUMIU, AVISO_SUMIU_CLAUDE, descreverPedido, rotuloDoValor, rotuloDaHora, rotuloDoDia, validadeDoPedido, type CompromissoVisto, type PedidoDoDono } from './pedidos-dono'

const AGORA = new Date('2026-12-12T15:00:00Z')
const criar = (o: Partial<PedidoDoDono> = {}): PedidoDoDono => ({
  id: 'p1', userId: 'u', casaId: 'c', acao: 'criar', titulo: 'Dentista', dia: '2026-12-18', horaInicio: '14:00', horaFim: '15:00', local: 'Clínica Centro', compromissoId: null, valor: null, grupo: null, sub: null, nota: null,
  criadoEm: '2026-12-12T14:00:00Z', expiraEm: '2026-12-13T14:00:00Z', decisao: null, ...o,
})
const excluir = (o: Partial<PedidoDoDono> = {}): PedidoDoDono => criar({ acao: 'excluir', titulo: null, dia: null, horaInicio: null, horaFim: null, local: null, compromissoId: 'k1', ...o })
const alvo = (o: Partial<CompromissoVisto> = {}): CompromissoVisto => ({ titulo: 'Reunião', dia: '2026-12-20', horaInicio: '09:30', horaFim: null, local: null, origem: 'muse', ...o })

describe('rótulos', () => {
  it('dia da semana e data; data ilegível volta como veio', () => {
    expect(rotuloDoDia('2026-12-18')).toBe('Sex 18/12')
    expect(rotuloDoDia('amanhã')).toBe('amanhã')
    expect(rotuloDoDia('2026-02-31')).toBe('2026-02-31')
  })
  it('hora com e sem fim e sem hora', () => {
    expect(rotuloDaHora('14:00', '15:00')).toBe('14:00 às 15:00')
    expect(rotuloDaHora('14:00', null)).toBe('14:00')
    expect(rotuloDaHora(null, null)).toBe('sem hora')
  })
  it('validade em minutos, em horas e vencida; data ilegível conta como vencida', () => {
    expect(validadeDoPedido('2026-12-12T15:40:00Z', AGORA)).toBe('Vence em 40 min')
    expect(validadeDoPedido('2026-12-12T20:00:00Z', AGORA)).toBe('Vence em 5 h')
    expect(validadeDoPedido('2026-12-12T15:00:00Z', AGORA)).toBe('Venceu')
    expect(validadeDoPedido('lixo', AGORA)).toBe('Venceu')
  })
})

describe('descreverPedido', () => {
  it('criar mostra o texto inteiro e avisa que a família toda, inclusive os filhos, vai ver', () => {
    const t = descreverPedido(criar(), null, AGORA)
    expect(t).toMatchObject({ acao: 'criar', rotulo: 'Criar compromisso', titulo: 'Dentista', quando: 'Sex 18/12 · 14:00 às 15:00', local: 'Clínica Centro', validade: 'Vence em 23 h', aviso: AVISO_CRIAR, podeConfirmar: true })
    expect(AVISO_CRIAR).toMatch(/filhos/)
  })
  it('excluir mostra o compromisso que será apagado', () => {
    expect(descreverPedido(excluir(), alvo(), AGORA)).toMatchObject({ acao: 'excluir', titulo: 'Reunião', quando: 'Dom 20/12 · 09:30', aviso: AVISO_EXCLUIR, podeConfirmar: true })
  })
  it('excluir de compromisso que sumiu ou que não é do Muse só permite recusar', () => {
    expect(descreverPedido(excluir(), null, AGORA)).toMatchObject({ aviso: AVISO_SUMIU, podeConfirmar: false })
    const doApp = descreverPedido(excluir(), alvo({ origem: null }), AGORA)
    expect(doApp).toMatchObject({ aviso: AVISO_SUMIU, podeConfirmar: false })
  })
})

describe('descreverPedido — conta', () => {
  const conta = (o: Partial<PedidoDoDono> = {}): PedidoDoDono => criar({ acao: 'conta', titulo: 'Ingresso cinema', dia: '2026-12-18', horaInicio: null, horaFim: null, local: null, valor: 80, grupo: 'Lazer', sub: 'Cinema', ...o })
  it('mostra nome, vencimento, valor e categoria, e deixa confirmar', () => {
    const t = descreverPedido(conta(), null, AGORA)
    expect(t).toMatchObject({ acao: 'conta', rotulo: 'Criar conta a pagar', titulo: 'Ingresso cinema', quando: 'Vence Sex 18/12', local: null, detalhe: 'R$ 80,00 · Lazer › Cinema', aviso: AVISO_CONTA, podeConfirmar: true })
  })
  it('sem sub mostra só a categoria', () => {
    expect(descreverPedido(conta({ sub: null }), null, AGORA).detalhe).toBe('R$ 80,00 · Lazer')
  })
  it('valor ilegível volta como "valor inválido", sem inventar número', () => {
    expect(descreverPedido(conta({ valor: null }), null, AGORA).detalhe).toBe('valor inválido · Lazer › Cinema')
    expect(rotuloDoValor(Number.NaN)).toBe('valor inválido')
    expect(rotuloDoValor(1234.5)).toBe('R$ 1.234,50')
  })
  it('o aviso diz que a conta é avulsa e que nada é pago', () => {
    expect(AVISO_CONTA).toMatch(/avulsa/)
    expect(AVISO_CONTA).toMatch(/Não paga nada/)
  })
})

describe('descreverPedido: gasto', () => {
  const gasto = (o: Partial<PedidoDoDono> = {}): PedidoDoDono => criar({ acao: 'gasto', titulo: 'Pipoca no cinema', dia: '2026-12-11', horaInicio: null, horaFim: null, local: null, valor: 42.9, grupo: 'Lazer', sub: 'Cinema', nota: 'Com as crianças', ...o })
  it('mostra descrição, data, valor, categoria e nota, e deixa confirmar', () => {
    expect(descreverPedido(gasto(), null, AGORA)).toMatchObject({ acao: 'gasto', rotulo: 'Lançar gasto', titulo: 'Pipoca no cinema', quando: 'Sex 11/12', local: null, detalhe: 'R$ 42,90 · Lazer › Cinema · Com as crianças', aviso: AVISO_GASTO, podeConfirmar: true })
  })
  it('sem sub mostra só o grupo; sem categoria mostra Outros; sem nota não mostra nota', () => {
    expect(descreverPedido(gasto({ sub: null, nota: null }), null, AGORA).detalhe).toBe('R$ 42,90 · Lazer')
    expect(descreverPedido(gasto({ grupo: null, sub: null, nota: null }), null, AGORA).detalhe).toBe('R$ 42,90 · Outros')
  })
  it('valor ilegível volta como "valor inválido"', () => {
    expect(descreverPedido(gasto({ valor: null }), null, AGORA).detalhe).toBe('valor inválido · Lazer › Cinema · Com as crianças')
  })
  it('gasto que parece já lançado ganha o alerta, mas continua confirmável; sem parecido não há alerta', () => {
    const t = descreverPedido(gasto(), null, AGORA, 2)
    expect(t.alerta).toBe(AVISO_GASTO_PARECIDO)
    expect(t.podeConfirmar).toBe(true)
    expect(descreverPedido(gasto(), null, AGORA, 0).alerta).toBeNull()
    expect(descreverPedido(gasto(), null, AGORA).alerta).toBeNull()
  })
  it('o alerta só existe no pedido de gasto', () => {
    expect(descreverPedido(criar(), null, AGORA, 3).alerta).toBeUndefined()
  })
  it('o aviso diz que é gasto manual e que não mexe na fatura do cartão', () => {
    expect(AVISO_GASTO).toMatch(/gasto manual/)
    expect(AVISO_GASTO).toMatch(/fatura do cartão/)
  })
})

// Conector do Claude, PR 4 (docs/passagem-mcp.md).
describe('descreverPedido: pedido do Claude', () => {
  it('mesmo texto, com o selo "via Claude"; o do Muse fica sem selo', () => {
    expect(descreverPedido(criar({ origem: 'claude' }), null, AGORA)).toMatchObject({ rotulo: 'Criar compromisso', titulo: 'Dentista', selo: 'via Claude' })
    expect(descreverPedido(criar(), null, AGORA).selo).toBeUndefined()
  })
  it('excluir só vale para compromisso que entrou pelo Claude', () => {
    expect(descreverPedido(excluir({ origem: 'claude' }), alvo({ origem: 'claude' }), AGORA)).toMatchObject({ aviso: AVISO_EXCLUIR, podeConfirmar: true })
    expect(descreverPedido(excluir({ origem: 'claude' }), alvo(), AGORA)).toMatchObject({ aviso: AVISO_SUMIU_CLAUDE, podeConfirmar: false })
    expect(descreverPedido(excluir(), alvo({ origem: 'claude' }), AGORA)).toMatchObject({ aviso: AVISO_SUMIU, podeConfirmar: false })
  })
})
