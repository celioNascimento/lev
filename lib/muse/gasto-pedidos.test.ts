import { describe, expect, it } from 'vitest'
import type { CategoriasConhecidas } from './conta-pedidos'
import {
  ERRO_CAMPOS_GASTO, ERRO_DATA_ANTIGA, ERRO_DATA_DO_GASTO, ERRO_DATA_FUTURA, ERRO_SUB_SEM_GRUPO, ERRO_VALOR_DO_GASTO,
  contarGastosParecidos, entradaDoGasto, pedidoDeGastoGuardado, validarFormaDoPedidoDeGasto, validarPedidoDeGasto,
} from './gasto-pedidos'
import { ERRO_GRUPO_DESCONHECIDO, ERRO_SUB_DESCONHECIDA } from './conta-pedidos'

const HOJE = '2026-12-13'
const CATEGORIAS: CategoriasConhecidas = { grupos: ['Lazer', 'Mercado', 'Saúde'], regras: [{ grupo: 'Lazer', sub: 'Cinema' }] }
const ok = { descricao: 'Pipoca no cinema', valor: 42.9, data: '2026-12-12', grupo: 'Lazer', sub: 'Cinema', nota: 'Com as crianças' }

describe('validarFormaDoPedidoDeGasto', () => {
  it('aceita o pedido completo', () => {
    expect(validarFormaDoPedidoDeGasto(ok, HOJE)).toEqual({ ok: true, valor: { descricao: 'Pipoca no cinema', valor: 42.9, data: '2026-12-12', grupo: 'Lazer', sub: 'Cinema', nota: 'Com as crianças' } })
  })
  it('só descrição e valor: data vira hoje, sem categoria e sem nota', () => {
    expect(validarFormaDoPedidoDeGasto({ descricao: 'Padaria', valor: 15 }, HOJE)).toEqual({ ok: true, valor: { descricao: 'Padaria', valor: 15, data: HOJE, grupo: null, sub: null, nota: '' } })
  })
  it('recusa campo desconhecido e corpo que não é objeto', () => {
    expect(validarFormaDoPedidoDeGasto({ ...ok, casaId: 'x' }, HOJE)).toEqual({ ok: false, erro: ERRO_CAMPOS_GASTO })
    expect(validarFormaDoPedidoDeGasto({ ...ok, conta: 'Dinheiro' }, HOJE)).toEqual({ ok: false, erro: ERRO_CAMPOS_GASTO })
    for (const corpo of [null, undefined, 'x', 3, []]) expect(validarFormaDoPedidoDeGasto(corpo, HOJE).ok).toBe(false)
  })
  it('valor só como número positivo, com no máximo centavos', () => {
    for (const valor of ['42', '1.500,00', 42.999, Number.NaN, Infinity, null, undefined]) {
      expect(validarFormaDoPedidoDeGasto({ ...ok, valor }, HOJE)).toEqual({ ok: false, erro: ERRO_VALOR_DO_GASTO })
    }
    expect(validarFormaDoPedidoDeGasto({ ...ok, valor: 0 }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDeGasto({ ...ok, valor: -5 }, HOJE).ok).toBe(false)
  })
  it('sem teto de valor abaixo do limite do banco (10 milhões)', () => {
    expect(validarFormaDoPedidoDeGasto({ ...ok, valor: 5000 }, HOJE).ok).toBe(true)
    expect(validarFormaDoPedidoDeGasto({ ...ok, valor: 10_000_001 }, HOJE).ok).toBe(false)
  })
  it('descrição de 2 a 80 letras, sem invisíveis e sem espaço sobrando', () => {
    expect(validarFormaDoPedidoDeGasto({ ...ok, descricao: 'x' }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDeGasto({ ...ok, descricao: 'a'.repeat(81) }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDeGasto({ ...ok, descricao: undefined }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDeGasto({ ...ok, descricao: '  Pipoca   grande  ' }, HOJE)).toMatchObject({ ok: true, valor: { descricao: 'Pipoca grande' } })
    expect(validarFormaDoPedidoDeGasto({ ...ok, descricao: 'Pipoca​‮grande' }, HOJE)).toMatchObject({ ok: true, valor: { descricao: 'Pipoca grande' } })
  })
  it('data: hoje e até 7 dias atrás valem', () => {
    expect(validarFormaDoPedidoDeGasto({ ...ok, data: HOJE }, HOJE).ok).toBe(true)
    expect(validarFormaDoPedidoDeGasto({ ...ok, data: '2026-12-06' }, HOJE).ok).toBe(true)
  })
  it('data com mais de 7 dias é recusada', () => {
    expect(validarFormaDoPedidoDeGasto({ ...ok, data: '2026-12-05' }, HOJE)).toEqual({ ok: false, erro: ERRO_DATA_ANTIGA })
  })
  it('data futura é recusada', () => {
    expect(validarFormaDoPedidoDeGasto({ ...ok, data: '2026-12-14' }, HOJE)).toEqual({ ok: false, erro: ERRO_DATA_FUTURA })
  })
  it('data que não existe, fora do formato ou que não é texto é recusada', () => {
    for (const data of ['2026-02-31', '13/12/2026', '2026-12-1', 20261213, '']) {
      expect(validarFormaDoPedidoDeGasto({ ...ok, data }, HOJE)).toEqual({ ok: false, erro: ERRO_DATA_DO_GASTO })
    }
  })
  it('a janela de dias passa a valer pela virada do mês e do ano', () => {
    expect(validarFormaDoPedidoDeGasto({ descricao: 'Mercado', valor: 10, data: '2025-12-28' }, '2026-01-03').ok).toBe(true)
    expect(validarFormaDoPedidoDeGasto({ descricao: 'Mercado', valor: 10, data: '2025-12-25' }, '2026-01-03')).toEqual({ ok: false, erro: ERRO_DATA_ANTIGA })
  })
  it('sub sem grupo é recusada; grupo vazio conta como sem grupo', () => {
    expect(validarFormaDoPedidoDeGasto({ descricao: 'Cinema', valor: 10, sub: 'Cinema' }, HOJE)).toEqual({ ok: false, erro: ERRO_SUB_SEM_GRUPO })
    expect(validarFormaDoPedidoDeGasto({ descricao: 'Cinema', valor: 10, grupo: '', sub: '' }, HOJE)).toMatchObject({ ok: true, valor: { grupo: null, sub: null } })
  })
  it('nota de até 200 letras', () => {
    expect(validarFormaDoPedidoDeGasto({ ...ok, nota: 'a'.repeat(200) }, HOJE).ok).toBe(true)
    expect(validarFormaDoPedidoDeGasto({ ...ok, nota: 'a'.repeat(201) }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDeGasto({ ...ok, nota: 42 }, HOJE).ok).toBe(false)
  })
})

describe('validarPedidoDeGasto (com as categorias da casa)', () => {
  it('troca grupo e sub pelo nome oficial', () => {
    expect(validarPedidoDeGasto({ ...ok, grupo: 'lazer', sub: 'CINEMA' }, HOJE, CATEGORIAS)).toMatchObject({ ok: true, valor: { grupo: 'Lazer', sub: 'Cinema' } })
    expect(validarPedidoDeGasto({ ...ok, grupo: 'saude', sub: undefined }, HOJE, CATEGORIAS)).toMatchObject({ ok: true, valor: { grupo: 'Saúde', sub: null } })
  })
  it('sem categoria passa direto (vai para Outros ao confirmar)', () => {
    expect(validarPedidoDeGasto({ descricao: 'Padaria', valor: 15 }, HOJE, CATEGORIAS)).toMatchObject({ ok: true, valor: { grupo: null, sub: null } })
  })
  it('grupo ou sub que o Levia não conhece é recusado', () => {
    expect(validarPedidoDeGasto({ ...ok, grupo: 'Viagens' }, HOJE, CATEGORIAS)).toEqual({ ok: false, erro: ERRO_GRUPO_DESCONHECIDO })
    expect(validarPedidoDeGasto({ ...ok, sub: 'Teatro' }, HOJE, CATEGORIAS)).toEqual({ ok: false, erro: ERRO_SUB_DESCONHECIDA })
  })
  it('erro de forma vem antes do erro de categoria', () => {
    expect(validarPedidoDeGasto({ ...ok, valor: '10', grupo: 'Viagens' }, HOJE, CATEGORIAS)).toEqual({ ok: false, erro: ERRO_VALOR_DO_GASTO })
  })
})

describe('pedidoDeGastoGuardado (ao confirmar)', () => {
  const guardado = { titulo: 'Pipoca no cinema', valor: 42.9, dia: '2026-12-12', grupo: 'Lazer', sub: 'Cinema', nota: 'Com as crianças' }
  it('confere de novo o que o banco guardou', () => {
    expect(pedidoDeGastoGuardado(guardado, HOJE)).toMatchObject({ ok: true, valor: { descricao: 'Pipoca no cinema', valor: 42.9, data: '2026-12-12', grupo: 'Lazer', sub: 'Cinema' } })
    expect(pedidoDeGastoGuardado({ ...guardado, valor: null }, HOJE).ok).toBe(false)
    expect(pedidoDeGastoGuardado({ ...guardado, dia: null }, HOJE)).toMatchObject({ ok: true, valor: { data: HOJE } })
  })
  it('pedido sem categoria nem nota continua válido', () => {
    expect(pedidoDeGastoGuardado({ titulo: 'Padaria', valor: 15, dia: HOJE, grupo: null, sub: null, nota: null }, HOJE)).toEqual({ ok: true, valor: { descricao: 'Padaria', valor: 15, data: HOJE, grupo: null, sub: null, nota: '' } })
  })
  it('ao confirmar a janela é de 8 dias, porque o pedido vale 24 h', () => {
    expect(pedidoDeGastoGuardado({ ...guardado, dia: '2026-12-05' }, HOJE).ok).toBe(true)
    expect(pedidoDeGastoGuardado({ ...guardado, dia: '2026-12-04' }, HOJE)).toEqual({ ok: false, erro: ERRO_DATA_ANTIGA })
  })
  it('dado estragado no banco é recusado', () => {
    expect(pedidoDeGastoGuardado({ ...guardado, dia: '2026-12-20' }, HOJE)).toEqual({ ok: false, erro: ERRO_DATA_FUTURA })
    expect(pedidoDeGastoGuardado({ ...guardado, titulo: null }, HOJE).ok).toBe(false)
  })
})

describe('entradaDoGasto', () => {
  it('é sempre gasto, e sem categoria cai em Outros', () => {
    expect(entradaDoGasto({ descricao: 'Padaria', valor: 15, data: HOJE, grupo: null, sub: null, nota: '' })).toEqual({ descricao: 'Padaria', valor: 15, tipo: 'gasto', data: HOJE, grupo: 'Outros', sub: null, nota: '' })
    expect(entradaDoGasto({ descricao: 'Cinema', valor: 80, data: HOJE, grupo: 'Lazer', sub: 'Cinema', nota: 'x' })).toMatchObject({ tipo: 'gasto', grupo: 'Lazer', sub: 'Cinema', nota: 'x' })
  })
})

describe('contarGastosParecidos (só avisa)', () => {
  const pedido = { valor: 42.9, data: '2026-12-12' }
  it('conta mesmo valor até 3 dias de diferença, para os dois lados', () => {
    expect(contarGastosParecidos(pedido, [{ valor: 42.9, dia: '2026-12-12' }, { valor: 42.9, dia: '2026-12-09' }, { valor: 42.9, dia: '2026-12-15' }])).toBe(3)
  })
  it('ignora valor diferente e data longe (mais de 3 dias)', () => {
    expect(contarGastosParecidos(pedido, [{ valor: 42.91, dia: '2026-12-12' }, { valor: 42.9, dia: '2026-12-08' }, { valor: 42.9, dia: '2026-12-16' }])).toBe(0)
  })
  it('saída de extrato (valor negativo) conta como o mesmo valor', () => {
    expect(contarGastosParecidos(pedido, [{ valor: -42.9, dia: '2026-12-11' }])).toBe(1)
  })
  it('sem gastos, nenhum aviso', () => {
    expect(contarGastosParecidos(pedido, [])).toBe(0)
  })
})
