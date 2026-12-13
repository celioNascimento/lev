import { describe, expect, it } from 'vitest'
import { avisoDeCartao, chaveDaConferencia, ehAvisoSeparado, eventosDeCartao, linhaDaConferencia, linhaDoResumo, quantidadeGuardada, type EntradaDaCasa } from './avisos-cartao'
import type { ConfigFatura } from './fatura'

// Dados inventados; nada de valores reais no repositório.

const CFG: ConfigFatura = { fechamento: 30, vencimento: 7 }
const base = (o: Partial<EntradaDaCasa> = {}): EntradaDaCasa => ({
  hoje: '2026-11-30',
  cartoes: [{ id: 'nu', nome: 'Nubank', faturaAtual: 100, limite: 1000, limiteDisponivel: 900, fechamento: null, vencimento: null }],
  casa: CFG,
  porCartao: {},
  faturas: [],
  pagas: [],
  transacoes: [],
  ...o,
})
const digitada = (total: number, o = {}) => ({ contaId: 'nu', mes: '2026-12', total, fechamento: null, vencimento: null, ...o })
const tipos = (e: EntradaDaCasa) => eventosDeCartao(e).map((x) => x.tipo)

describe('fatura fechou sem total', () => {
  it('avisa no dia do fechamento, uma vez (chave por fatura)', () => {
    const [ev] = eventosDeCartao(base())
    expect(ev).toMatchObject({ tipo: 'fechou', chave: 'cartao:fechou:nu:2026-12', cartaoId: 'nu', nome: 'Nubank' })
  })
  it('nos dias seguintes não repete (decisão: 8h, uma vez só)', () => {
    expect(tipos(base({ hoje: '2026-12-01' }))).not.toContain('fechou')
  })
  it('com o total do app já digitado, não avisa', () => {
    expect(tipos(base({ faturas: [digitada(300)] }))).not.toContain('fechou')
  })
  it('fatura paga à mão ou cartão parado não avisam', () => {
    expect(tipos(base({ pagas: [{ contaId: 'nu', mes: '2026-12' }] }))).not.toContain('fechou')
    expect(tipos(base({ cartoes: [{ id: 'nu', nome: 'Nubank', faturaAtual: 0, limite: null, limiteDisponivel: null, fechamento: null, vencimento: null }] }))).toEqual([])
  })
})

describe('fatura vence', () => {
  it('amanhã e hoje, com o valor do total digitado', () => {
    expect(eventosDeCartao(base({ hoje: '2026-12-06', faturas: [digitada(250)] }))).toEqual([expect.objectContaining({ tipo: 'vence_amanha', chave: 'cartao:vence:nu:2026-12:amanha', valor: 250 }), expect.objectContaining({ tipo: 'nao_confere' })])
    expect(tipos(base({ hoje: '2026-12-07', faturas: [digitada(250)] }))).toContain('vence_hoje')
  })
  it('dois dias antes ou depois do vencimento não avisa', () => {
    expect(tipos(base({ hoje: '2026-12-05', faturas: [digitada(250)] }))).not.toContain('vence_amanha')
  })
  it('fatura paga nunca avisa (à mão)', () => {
    const e = base({ hoje: '2026-12-06', faturas: [digitada(250)], pagas: [{ contaId: 'nu', mes: '2026-12' }] })
    expect(tipos(e)).not.toContain('vence_amanha')
  })
  it('fatura sem nada a pagar não avisa', () => {
    expect(tipos(base({ hoje: '2026-12-06', faturas: [digitada(0)] }))).not.toContain('vence_amanha')
  })
})

describe('limite alto', () => {
  const comLimite = (limiteDisponivel: number | null, limite: number | null = 1000) => base({ hoje: '2026-12-01', faturas: [digitada(100)], cartoes: [{ id: 'nu', nome: 'Nubank', faturaAtual: 100, limite, limiteDisponivel, fechamento: null, vencimento: null }] })
  it('em 80% ou mais, uma vez por fatura (a chave leva o mês da fatura)', () => {
    expect(eventosDeCartao(comLimite(200)).find((x) => x.tipo === 'limite')).toMatchObject({ chave: 'cartao:limite:nu:2026-12', percentual: 80 })
    expect(eventosDeCartao(comLimite(150)).find((x) => x.tipo === 'limite')).toMatchObject({ percentual: 85 })
  })
  it('abaixo de 80% não avisa', () => {
    expect(tipos(comLimite(201))).not.toContain('limite')
  })
  it('sem limite cadastrado, não avisa', () => {
    expect(tipos(comLimite(null, null))).not.toContain('limite')
  })
})

describe('fatura que não confere', () => {
  it('fechada, com total digitado diferente da soma lida: avisa com a diferença', () => {
    const ev = eventosDeCartao(base({ hoje: '2026-12-03', faturas: [digitada(250)] })).find((x) => x.tipo === 'nao_confere')
    expect(ev).toMatchObject({ chave: 'cartao:naoconfere:nu:2026-12', valor: 250 })
  })
  it('total igual à soma (confere) não avisa', () => {
    expect(tipos(base({ hoje: '2026-12-03', faturas: [digitada(0)] }))).not.toContain('nao_confere')
  })
  it('fatura ainda aberta ou sem total digitado não avisa', () => {
    expect(tipos(base({ hoje: '2026-11-20', faturas: [digitada(250)] }))).not.toContain('nao_confere')
    expect(tipos(base({ hoje: '2026-12-03' }))).not.toContain('nao_confere')
  })
})

describe('textos', () => {
  const ev = (o = {}) => ({ tipo: 'vence_amanha' as const, chave: 'k', cartaoId: 'nu', nome: 'Nubank', valor: 250, percentual: null, ...o })
  it('vence: com valor só para quem quer', () => {
    expect(avisoDeCartao(ev(), true)).toMatchObject({ titulo: 'Fatura vence amanhã', url: '/contas/cartao' })
    expect(avisoDeCartao(ev(), true).corpo).toMatch(/^Nubank · R\$.*250,00$/)
    expect(avisoDeCartao(ev(), false).corpo).toBe('Nubank')
    expect(avisoDeCartao(ev({ tipo: 'vence_hoje' }), false).titulo).toBe('Fatura vence hoje')
  })
  it('fechou: nunca leva valor e manda digitar o total', () => {
    expect(avisoDeCartao(ev({ tipo: 'fechou', valor: null }), true)).toMatchObject({ titulo: 'Fatura fechou', corpo: 'Nubank: digite o total do app para o Levia conferir.' })
  })
  it('resumo: limite e não confere; o valor da diferença só com a chave', () => {
    expect(linhaDoResumo(ev({ tipo: 'limite', percentual: 85 }), true)).toBe('Nubank em 85% do limite')
    expect(linhaDoResumo(ev({ tipo: 'nao_confere' }), false)).toBe('Fatura Nubank não confere')
    expect(linhaDoResumo(ev({ tipo: 'nao_confere' }), true)).toMatch(/^Fatura Nubank não confere \(R\$.*250,00 de diferença\)$/)
    expect(linhaDoResumo(ev({ tipo: 'fechou' }), true)).toBeNull()
  })
  it('quais avisos saem separados do resumo', () => {
    expect(['vence_amanha', 'vence_hoje', 'fechou'].every((t) => ehAvisoSeparado(t as never))).toBe(true)
    expect(ehAvisoSeparado('limite')).toBe(false)
    expect(ehAvisoSeparado('nao_confere')).toBe(false)
  })
})

describe('conferência pendente', () => {
  it('a chave guarda o total e a leitura pega o maior da casa certa', () => {
    expect(linhaDaConferencia(3)).toBe('Conferir lançamentos (3)')
    expect(chaveDaConferencia('casa1', 3)).toBe('cartao:conf:casa1:3')
    expect(quantidadeGuardada('casa1', [])).toBe(0)
    expect(quantidadeGuardada('casa1', ['cartao:conf:casa1:3', 'cartao:conf:casa2:9'])).toBe(3)
    expect(quantidadeGuardada('casa1', ['cartao:conf:casa1:abc'])).toBe(0)
  })
})
