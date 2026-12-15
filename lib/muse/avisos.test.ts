import { describe, expect, it } from 'vitest'
import { avisoDaLeituraDoMuse, avisoDoPedidoDoMuse, URL_PEDIDOS_DO_MUSE } from './avisos'
import type { PedidoDeAgenda } from './respostas'

const base: PedidoDeAgenda = { id: 'p1', acao: 'criar', titulo: 'Jantar', dia: '2026-12-24', horaInicio: '19:30', horaFim: null, local: 'Casa da vó', compromissoId: null, valor: null, grupo: null, sub: null, nota: null, expiraEm: '2026-12-25T00:00:00.000Z', decisao: null }

describe('avisoDoPedidoDoMuse', () => {
  it('criar compromisso: título, dia e hora; nunca o local', () => {
    const a = avisoDoPedidoDoMuse(base, true)
    expect(a).toEqual({ titulo: 'Pedido do Muse', corpo: 'Muse propõe: Jantar, 24/12 19h30', url: URL_PEDIDOS_DO_MUSE, tag: 'muse-pedido:p1' })
    expect(a?.corpo).not.toContain('vó')
  })
  it('criar compromisso sem hora: só o dia', () => {
    expect(avisoDoPedidoDoMuse({ ...base, horaInicio: null }, true)?.corpo).toBe('Muse propõe: Jantar, 24/12')
  })
  it('excluir: só o título do compromisso (ou um texto genérico sem ele)', () => {
    const ex = { ...base, acao: 'excluir' as const, dia: null, horaInicio: null, compromissoId: 'c1' }
    expect(avisoDoPedidoDoMuse({ ...ex, titulo: 'Jantar' }, true)?.corpo).toBe('Muse propõe excluir: Jantar')
    expect(avisoDoPedidoDoMuse({ ...ex, titulo: null }, true)?.corpo).toBe('Muse propõe excluir um compromisso')
  })
  it('conta a pagar: o valor só aparece com "Mostrar valores"', () => {
    const conta = { ...base, acao: 'conta' as const, titulo: 'Luz', dia: '2026-12-20', horaInicio: null, local: null, valor: 180, grupo: 'Moradia', sub: null }
    expect(avisoDoPedidoDoMuse(conta, true)?.corpo).toMatch(/^Muse propõe conta: Luz, vence 20\/12 · R\$\s180,00$/)
    const sem = avisoDoPedidoDoMuse(conta, false)
    expect(sem?.corpo).toBe('Muse propõe conta: Luz, vence 20/12')
    expect(sem?.corpo).not.toContain('180')
  })
  it('gasto: descrição e dia; o valor só aparece com "Mostrar valores"; nunca a nota nem a categoria', () => {
    const gasto = { ...base, acao: 'gasto' as const, titulo: 'Pipoca no cinema', dia: '2026-12-11', horaInicio: null, local: null, valor: 42.9, grupo: 'Lazer', sub: 'Cinema', nota: 'Com as crianças' }
    expect(avisoDoPedidoDoMuse(gasto, true)?.corpo).toMatch(/^Muse propõe gasto: Pipoca no cinema, 11\/12 · R\$\s42,90$/)
    const sem = avisoDoPedidoDoMuse(gasto, false)
    expect(sem?.corpo).toBe('Muse propõe gasto: Pipoca no cinema, 11/12')
    for (const a of [avisoDoPedidoDoMuse(gasto, true), sem]) {
      expect(a?.corpo).not.toContain('crianças')
      expect(a?.corpo).not.toContain('Lazer')
    }
  })
  it('pedido sem título ou dia (dado ilegível) não gera aviso', () => {
    expect(avisoDoPedidoDoMuse({ ...base, titulo: null }, true)).toBeNull()
    expect(avisoDoPedidoDoMuse({ ...base, dia: null }, true)).toBeNull()
  })
})

describe('avisoDaLeituraDoMuse', () => {
  it('diz só quantos pontos, leva às Análises e tem tag fixa (a nova substitui a anterior)', () => {
    const a = avisoDaLeituraDoMuse(3)
    expect(a).toMatchObject({ titulo: 'Análise do Muse', corpo: 'O Muse enviou uma análise: 3 pontos', url: '/analises', tag: 'muse-leitura' })
    expect(avisoDaLeituraDoMuse(1).corpo).toBe('O Muse enviou uma análise: 1 ponto')
  })
})

describe('onde o aviso do Muse abre', () => {
  it('abre a tela de aceite, não a de configuração', () => {
    expect(URL_PEDIDOS_DO_MUSE).toBe('/pedidos-do-muse')
  })
})
