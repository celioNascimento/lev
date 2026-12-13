import { describe, expect, it } from 'vitest'
import { AVISO_CRIAR, AVISO_EXCLUIR, AVISO_SUMIU, descreverPedido, rotuloDaHora, rotuloDoDia, validadeDoPedido, type CompromissoVisto, type PedidoDoDono } from './pedidos-dono'

const AGORA = new Date('2026-12-12T15:00:00Z')
const criar = (o: Partial<PedidoDoDono> = {}): PedidoDoDono => ({
  id: 'p1', userId: 'u', casaId: 'c', acao: 'criar', titulo: 'Dentista', dia: '2026-12-18', horaInicio: '14:00', horaFim: '15:00', local: 'Clínica Centro', compromissoId: null,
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
