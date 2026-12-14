import { describe, expect, it } from 'vitest'
import { acharPedidoIgual } from './agenda-pedidos'
import { ERRO_GRUPO_DESCONHECIDO, ERRO_VALOR_COM_CENTAVOS, type CategoriasConhecidas } from './conta-pedidos'
import { ERRO_CAMPOS_PLANO, compromissoDoPlano, custoDoPlano, pedidoDePlanoGuardado, quemVeDoPlano, validarFormaDoPedidoDePlano, validarPedidoDePlano, type PedidoDePlano } from './plano-pedidos'

const HOJE = '2026-12-13'
const CATEGORIAS: CategoriasConhecidas = { grupos: ['Lazer', 'Comer fora'], regras: [] }
const ok = { titulo: 'Jantar de aniversário de casamento', dia: '2027-01-12', horaInicio: '20:00', horaFim: '22:30', local: 'Restaurante', valor: 450, grupo: 'Comer fora' }

describe('validarFormaDoPedidoDePlano', () => {
  it('aceita o pedido completo e o mínimo (título, dia, valor e grupo)', () => {
    expect(validarFormaDoPedidoDePlano(ok, HOJE)).toMatchObject({ ok: true, valor: { titulo: ok.titulo, dia: ok.dia, valor: 450, grupo: 'Comer fora', horaInicio: '20:00', local: 'Restaurante' } })
    expect(validarFormaDoPedidoDePlano({ titulo: 'Viagem', dia: HOJE, valor: 1800.5, grupo: 'Lazer' }, HOJE)).toMatchObject({ ok: true, valor: { valor: 1800.5, horaInicio: null, local: null } })
  })
  it('recusa campo fora da lista (sub, nota, repete, convidados)', () => {
    for (const extra of [{ sub: 'Cinema' }, { nota: 'x' }, { repete: 'semanal' }, { convidados: ['a'] }, { soAdultos: false }]) {
      expect(validarFormaDoPedidoDePlano({ ...ok, ...extra }, HOJE)).toEqual({ ok: false, erro: ERRO_CAMPOS_PLANO })
    }
  })
  it('valor só como número positivo com no máximo centavos', () => {
    for (const valor of ['450', '1.500,00', 450.123, Number.NaN, null, undefined]) {
      expect(validarFormaDoPedidoDePlano({ ...ok, valor }, HOJE)).toEqual({ ok: false, erro: ERRO_VALOR_COM_CENTAVOS })
    }
    expect(validarFormaDoPedidoDePlano({ ...ok, valor: 0 }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDePlano({ ...ok, valor: -1 }, HOJE).ok).toBe(false)
  })
  it('dia passado, hora ruim e grupo vazio são recusados; corpo que não é objeto também', () => {
    expect(validarFormaDoPedidoDePlano({ ...ok, dia: '2026-12-12' }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDePlano({ ...ok, horaFim: '19:00' }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDePlano({ ...ok, grupo: '' }, HOJE).ok).toBe(false)
    for (const corpo of [null, 'x', [], 5]) expect(validarFormaDoPedidoDePlano(corpo, HOJE).ok).toBe(false)
  })
})

describe('validarPedidoDePlano', () => {
  it('troca o grupo pelo nome oficial do Levia', () => {
    expect(validarPedidoDePlano({ ...ok, grupo: 'comer FORA' }, HOJE, CATEGORIAS)).toMatchObject({ ok: true, valor: { grupo: 'Comer fora' } })
  })
  it('grupo que o Levia não conhece é recusado', () => {
    expect(validarPedidoDePlano({ ...ok, grupo: 'Viagens' }, HOJE, CATEGORIAS)).toEqual({ ok: false, erro: ERRO_GRUPO_DESCONHECIDO })
  })
})

describe('pedidoDePlanoGuardado', () => {
  const g = { titulo: ok.titulo, dia: ok.dia, horaInicio: null, horaFim: null, local: null, valor: 450, grupo: 'Lazer' }
  it('confere de novo o que o banco guardou', () => {
    expect(pedidoDePlanoGuardado(g, HOJE)).toMatchObject({ ok: true, valor: { valor: 450, grupo: 'Lazer', local: null } })
    expect(pedidoDePlanoGuardado({ ...g, valor: null }, HOJE).ok).toBe(false)
    expect(pedidoDePlanoGuardado({ ...g, dia: '2026-12-01' }, HOJE).ok).toBe(false)
  })
})

describe('quem vê e o compromisso do plano', () => {
  const plano = (validarFormaDoPedidoDePlano(ok, HOJE) as { ok: true; valor: PedidoDePlano }).valor
  it('qualquer valor estranho vira "só eu" (falha fechada)', () => {
    for (const v of [undefined, null, '', 'todos', 'ADULTOS', 1, {}]) expect(quemVeDoPlano(v)).toBe('so_eu')
    expect(quemVeDoPlano('adultos')).toBe('adultos')
    expect(quemVeDoPlano('so_eu')).toBe('so_eu')
  })
  it('só eu: só adultos e só o criador convidado; os dois adultos: todos os adultos', () => {
    expect(compromissoDoPlano(plano, 'so_eu')).toMatchObject({ soAdultos: true, paraTodos: false, soOCriador: true, repete: 'nao' })
    expect(compromissoDoPlano(plano, 'adultos')).toMatchObject({ soAdultos: true, paraTodos: true, soOCriador: false, repete: 'nao' })
  })
  it('o custo leva o valor e o grupo', () => {
    expect(custoDoPlano(plano)).toEqual({ valor: 450, categoria: 'Comer fora' })
  })
  it('pedido de plano igual ao pendente é reconhecido (sem duplicar)', () => {
    const pend = [{ acao: 'plano' as const, dados: plano, id: 'x' }]
    expect(acharPedidoIgual(pend, { acao: 'plano', dados: plano })).toBeTruthy()
    expect(acharPedidoIgual(pend, { acao: 'plano', dados: { ...plano, valor: 451 } })).toBeFalsy()
  })
})
