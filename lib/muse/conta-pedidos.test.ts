import { describe, expect, it } from 'vitest'
import { acharPedidoIgual } from './agenda-pedidos'
import {
  ERRO_CAMPOS_CONTA, ERRO_GRUPO_DESCONHECIDO, ERRO_SUB_DESCONHECIDA, ERRO_VALOR_COM_CENTAVOS, ERRO_VENCIMENTO, ERRO_VENCIMENTO_PASSADO,
  entradaDaConta, pedidoDeContaGuardado, validarFormaDoPedidoDeConta, validarPedidoDeConta, type CategoriasConhecidas, type PedidoDeConta,
} from './conta-pedidos'

const HOJE = '2026-12-12'
const CATEGORIAS: CategoriasConhecidas = { grupos: ['Lazer', 'Moradia', 'Saúde'], regras: [{ grupo: 'Lazer', sub: 'Cinema' }] }
const ok = { nome: 'Ingresso cinema', valor: 80, vencimento: '2026-12-18', grupo: 'Lazer', sub: 'Cinema' }

describe('validarFormaDoPedidoDeConta', () => {
  it('aceita o pedido completo e sem sub', () => {
    expect(validarFormaDoPedidoDeConta(ok, HOJE)).toEqual({ ok: true, valor: ok })
    expect(validarFormaDoPedidoDeConta({ nome: 'Dentista', valor: 150.5, vencimento: HOJE, grupo: 'Saúde' }, HOJE)).toEqual({ ok: true, valor: { nome: 'Dentista', valor: 150.5, vencimento: HOJE, grupo: 'Saúde', sub: null } })
  })
  it('hoje vale; dia passado é recusado', () => {
    expect(validarFormaDoPedidoDeConta({ ...ok, vencimento: HOJE }, HOJE).ok).toBe(true)
    expect(validarFormaDoPedidoDeConta({ ...ok, vencimento: '2026-12-11' }, HOJE)).toEqual({ ok: false, erro: ERRO_VENCIMENTO_PASSADO })
  })
  it('data que não existe ou fora do formato é recusada', () => {
    for (const vencimento of ['2026-02-31', '18/12/2026', '2026-12-1', 20261218, null, undefined]) {
      expect(validarFormaDoPedidoDeConta({ ...ok, vencimento }, HOJE)).toEqual({ ok: false, erro: ERRO_VENCIMENTO })
    }
  })
  it('data longe demais é recusada (a mesma regra que cria a conta)', () => {
    expect(validarFormaDoPedidoDeConta({ ...ok, vencimento: '2035-01-01' }, HOJE).ok).toBe(false)
  })
  it('valor só como número, positivo, com no máximo centavos', () => {
    for (const valor of ['80', '1.500,00', 80.123, Number.NaN, Infinity, null, undefined]) {
      expect(validarFormaDoPedidoDeConta({ ...ok, valor }, HOJE)).toEqual({ ok: false, erro: ERRO_VALOR_COM_CENTAVOS })
    }
    expect(validarFormaDoPedidoDeConta({ ...ok, valor: 0 }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDeConta({ ...ok, valor: -5 }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDeConta({ ...ok, valor: 10_000_001 }, HOJE).ok).toBe(false)
  })
  it('nome de 2 a 30 letras; sem invisíveis e sem espaço sobrando', () => {
    expect(validarFormaDoPedidoDeConta({ ...ok, nome: 'x' }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDeConta({ ...ok, nome: 'a'.repeat(31) }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDeConta({ ...ok, nome: '  Ingresso   cinema  ' }, HOJE)).toMatchObject({ ok: true, valor: { nome: 'Ingresso cinema' } })
    expect(validarFormaDoPedidoDeConta({ ...ok, nome: 'Ingresso​cinema' }, HOJE)).toMatchObject({ ok: true, valor: { nome: 'Ingresso cinema' } })
  })
  it('campo a mais (inclusive casaId, recorrencia e pago) ou corpo que não é objeto = recusado', () => {
    for (const extra of [{ casaId: 'outra' }, { recorrencia: 'mensal' }, { pago: true }, { userId: 'x' }]) {
      expect(validarFormaDoPedidoDeConta({ ...ok, ...extra }, HOJE)).toEqual({ ok: false, erro: ERRO_CAMPOS_CONTA })
    }
    for (const corpo of [null, undefined, 'texto', 5, [], [ok]]) expect(validarFormaDoPedidoDeConta(corpo, HOJE).ok).toBe(false)
  })
  it('grupo vazio ou reservado é recusado', () => {
    expect(validarFormaDoPedidoDeConta({ ...ok, grupo: '' }, HOJE).ok).toBe(false)
    expect(validarFormaDoPedidoDeConta({ ...ok, grupo: 'Em processamento' }, HOJE).ok).toBe(false)
  })
})

describe('validarPedidoDeConta (forma + categoria que existe)', () => {
  it('troca grupo e sub pelo nome oficial, sem diferenciar maiúsculas e acentos', () => {
    expect(validarPedidoDeConta({ ...ok, grupo: 'lazer', sub: 'CINEMA' }, HOJE, CATEGORIAS)).toEqual({ ok: true, valor: ok })
    expect(validarPedidoDeConta({ ...ok, grupo: 'saude', sub: undefined }, HOJE, CATEGORIAS)).toMatchObject({ ok: true, valor: { grupo: 'Saúde', sub: null } })
  })
  it('grupo que o Levia não conhece é recusado', () => {
    expect(validarPedidoDeConta({ ...ok, grupo: 'Viagem', sub: undefined }, HOJE, CATEGORIAS)).toEqual({ ok: false, erro: ERRO_GRUPO_DESCONHECIDO })
  })
  it('sub que não existe nessa categoria é recusada (mesmo existindo em outra)', () => {
    expect(validarPedidoDeConta({ ...ok, sub: 'Teatro' }, HOJE, CATEGORIAS)).toEqual({ ok: false, erro: ERRO_SUB_DESCONHECIDA })
    expect(validarPedidoDeConta({ ...ok, grupo: 'Moradia', sub: 'Cinema' }, HOJE, CATEGORIAS)).toEqual({ ok: false, erro: ERRO_SUB_DESCONHECIDA })
  })
  it('sub criada pela casa (nas regras) vale', () => {
    const c: CategoriasConhecidas = { ...CATEGORIAS, regras: [{ grupo: 'Saúde', sub: 'Fisioterapia' }] }
    expect(validarPedidoDeConta({ nome: 'Sessão', valor: 120, vencimento: HOJE, grupo: 'Saúde', sub: 'fisioterapia' }, HOJE, c)).toMatchObject({ ok: true, valor: { sub: 'Fisioterapia' } })
  })
  it('a mensagem de erro é fixa: não devolve o texto que o Muse mandou', () => {
    const r = validarPedidoDeConta({ ...ok, grupo: 'SEGREDO-123', sub: undefined }, HOJE, CATEGORIAS)
    expect(JSON.stringify(r)).not.toContain('SEGREDO-123')
  })
})

describe('entradaDaConta e pedidoDeContaGuardado', () => {
  it('a conta criada é sempre avulsa, com a data do vencimento', () => {
    expect(entradaDaConta(ok as PedidoDeConta)).toEqual({ nome: 'Ingresso cinema', grupo: 'Lazer', sub: 'Cinema', recorrencia: 'avulsa', data: '2026-12-18', valorEstimado: 80 })
  })
  it('o que veio do banco é conferido de novo (dado estragado não vira conta)', () => {
    const guardado = { titulo: 'Ingresso cinema', valor: 80, dia: '2026-12-18', grupo: 'Lazer', sub: 'Cinema' }
    expect(pedidoDeContaGuardado(guardado, HOJE)).toEqual({ ok: true, valor: ok })
    expect(pedidoDeContaGuardado({ ...guardado, sub: null }, HOJE)).toMatchObject({ ok: true, valor: { sub: null } })
    expect(pedidoDeContaGuardado({ ...guardado, titulo: '' }, HOJE).ok).toBe(false)
    expect(pedidoDeContaGuardado({ ...guardado, valor: null }, HOJE).ok).toBe(false)
    expect(pedidoDeContaGuardado({ ...guardado, dia: null }, HOJE).ok).toBe(false)
    expect(pedidoDeContaGuardado({ ...guardado, grupo: null }, HOJE).ok).toBe(false)
  })
  it('vencimento que passou até a confirmação é recusado', () => {
    expect(pedidoDeContaGuardado({ titulo: 'Luz', valor: 10, dia: '2026-12-11', grupo: 'Moradia', sub: null }, HOJE)).toEqual({ ok: false, erro: ERRO_VENCIMENTO_PASSADO })
  })
})

describe('repetição do pedido de conta', () => {
  const dados: PedidoDeConta = ok
  it('mesmo pedido pendente é reconhecido, sem diferenciar maiúsculas; valor ou data diferentes, não', () => {
    const pendentes = [{ acao: 'conta' as const, dados, id: 'p1' }]
    expect(acharPedidoIgual(pendentes, { acao: 'conta', dados: { ...dados, nome: 'INGRESSO CINEMA' } })?.id).toBe('p1')
    expect(acharPedidoIgual(pendentes, { acao: 'conta', dados: { ...dados, valor: 81 } })).toBeUndefined()
    expect(acharPedidoIgual(pendentes, { acao: 'conta', dados: { ...dados, vencimento: '2026-12-19' } })).toBeUndefined()
    expect(acharPedidoIgual(pendentes, { acao: 'conta', dados: { ...dados, sub: null } })).toBeUndefined()
  })
  it('um pedido de compromisso com o mesmo texto não se confunde com o de conta', () => {
    const pendentes = [{ acao: 'criar' as const, dados: { titulo: 'Ingresso cinema', dia: '2026-12-18', horaInicio: null, horaFim: null, local: null }, id: 'c1' }]
    expect(acharPedidoIgual(pendentes, { acao: 'conta', dados })).toBeUndefined()
  })
})
