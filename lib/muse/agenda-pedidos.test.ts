import { describe, expect, it } from 'vitest'
import {
  CAMPOS_DO_PEDIDO,
  ERRO_CAMPOS,
  ERRO_DIA_PASSADO,
  ERRO_PEDIDO_PENDENTES,
  ERRO_PEDIDO_POR_HORA,
  LIMITE_PEDIDOS_POR_HORA,
  LIMITE_PENDENTES,
  VALIDADE_PEDIDO_HORAS,
  acharPedidoIgual,
  compromissoDoPedido,
  escopoDaChave,
  expiracaoDoPedido,
  podeCriarPedido,
  podeDecidirPedido,
  podeExcluirPeloMuse,
  podeProporAgenda,
  situacaoDoPedido,
  validarPedidoDeCriar,
  validarPedidoDeExcluir,
} from './agenda-pedidos'

const AGORA = new Date('2026-12-12T12:00:00Z')
const HOJE = '2026-12-12'
const ID = '3f2c1a9e-5b7d-4e21-9c0a-1d2e3f4a5b6c'

describe('escopo da chave', () => {
  it('só "agenda" dá poder; qualquer outro valor vira leitura', () => {
    expect(escopoDaChave('agenda')).toBe('agenda')
    for (const v of ['leitura', 'AGENDA', 'escrita', '', null, undefined, 1, {}]) expect(escopoDaChave(v)).toBe('leitura')
  })
  it('só o escopo agenda pode propor', () => {
    expect(podeProporAgenda('agenda')).toBe(true)
    for (const v of ['leitura', 'admin', null, undefined, true]) expect(podeProporAgenda(v)).toBe(false)
  })
})

describe('validade e limites', () => {
  it('o pedido vale 24 horas', () => {
    expect(VALIDADE_PEDIDO_HORAS).toBe(24)
    expect(expiracaoDoPedido(AGORA).toISOString()).toBe('2026-12-13T12:00:00.000Z')
  })
  it('até 4 pendentes passa; o 5º pendente já barra', () => {
    expect(podeCriarPedido({ pendentes: LIMITE_PENDENTES - 1, naUltimaHora: 0 }).ok).toBe(true)
    expect(podeCriarPedido({ pendentes: LIMITE_PENDENTES, naUltimaHora: 0 })).toEqual({ ok: false, erro: ERRO_PEDIDO_PENDENTES })
  })
  it('o 10º pedido da hora passa; o 11º é barrado', () => {
    expect(podeCriarPedido({ pendentes: 0, naUltimaHora: LIMITE_PEDIDOS_POR_HORA - 1 }).ok).toBe(true)
    expect(podeCriarPedido({ pendentes: 0, naUltimaHora: LIMITE_PEDIDOS_POR_HORA })).toEqual({ ok: false, erro: ERRO_PEDIDO_POR_HORA })
  })
  it('contagem ilegível barra (falha fechada)', () => {
    expect(podeCriarPedido({ pendentes: Number.NaN, naUltimaHora: 0 }).ok).toBe(false)
    expect(podeCriarPedido({ pendentes: 0, naUltimaHora: Number.POSITIVE_INFINITY }).ok).toBe(false)
  })
})

describe('validarPedidoDeCriar', () => {
  const ok = { titulo: 'Dentista', dia: '2026-12-15', horaInicio: '14:00', horaFim: '15:00', local: 'Clínica Centro' }
  it('aceita título, dia, horas e local', () => {
    const r = validarPedidoDeCriar(ok, HOJE)
    expect(r).toEqual({ ok: true, valor: ok })
  })
  it('hora e local são opcionais', () => {
    expect(validarPedidoDeCriar({ titulo: 'Reunião', dia: '2026-12-15' }, HOJE)).toEqual({ ok: true, valor: { titulo: 'Reunião', dia: '2026-12-15', horaInicio: null, horaFim: null, local: null } })
  })
  it('hoje vale; ontem não', () => {
    expect(validarPedidoDeCriar({ titulo: 'A', dia: HOJE }, HOJE).ok).toBe(true)
    expect(validarPedidoDeCriar({ titulo: 'A', dia: '2026-12-11' }, HOJE)).toEqual({ ok: false, erro: ERRO_DIA_PASSADO })
  })
  it('recusa qualquer campo fora da lista (repetição, só adultos, convidados, casa, usuário)', () => {
    for (const extra of [{ repete: 'semanal' }, { soAdultos: true }, { paraTodos: false }, { convidados: ['x'] }, { casaId: 'x' }, { criadoPor: 'x' }, { origem: 'app' }, { repeteAte: '2027-01-01' }]) {
      expect(validarPedidoDeCriar({ ...ok, ...extra }, HOJE)).toEqual({ ok: false, erro: ERRO_CAMPOS })
    }
  })
  it('recusa corpo que não é objeto', () => {
    for (const v of [null, undefined, 'texto', 3, [], [ok]]) expect(validarPedidoDeCriar(v, HOJE).ok).toBe(false)
  })
  it('reaproveita as regras do Quadro: título, dia, horas e tamanhos', () => {
    expect(validarPedidoDeCriar({ titulo: '  ', dia: '2026-12-15' }, HOJE).ok).toBe(false)
    expect(validarPedidoDeCriar({ titulo: 'A', dia: '2026-02-30' }, HOJE).ok).toBe(false)
    expect(validarPedidoDeCriar({ titulo: 'A', dia: '2026-12-15', horaInicio: '25:00' }, HOJE).ok).toBe(false)
    expect(validarPedidoDeCriar({ titulo: 'A', dia: '2026-12-15', horaInicio: '10:00', horaFim: '09:00' }, HOJE).ok).toBe(false)
    expect(validarPedidoDeCriar({ titulo: 'A', dia: '2026-12-15', horaFim: '09:00' }, HOJE).ok).toBe(false)
    expect(validarPedidoDeCriar({ titulo: 'x'.repeat(81), dia: '2026-12-15' }, HOJE).ok).toBe(false)
    expect(validarPedidoDeCriar({ titulo: 'A', dia: '2026-12-15', local: 'x'.repeat(81) }, HOJE).ok).toBe(false)
  })
  it('troca caracteres de controle e invisíveis por espaço no título e no local', () => {
    const r = validarPedidoDeCriar({ titulo: 'Den‮tista\nreal', dia: '2026-12-15', local: 'Sala​1' }, HOJE)
    expect(r.ok && r.valor.titulo).toBe('Den tista real')
    expect(r.ok && r.valor.local).toBe('Sala 1')
  })
  it('título só de invisíveis conta como vazio', () => {
    expect(validarPedidoDeCriar({ titulo: '​​', dia: '2026-12-15' }, HOJE).ok).toBe(false)
  })
  it('a lista de campos permitidos é a combinada (mudar exige mudar este teste)', () => {
    expect([...CAMPOS_DO_PEDIDO]).toEqual(['titulo', 'dia', 'horaInicio', 'horaFim', 'local'])
  })
})

describe('compromissoDoPedido', () => {
  it('vira compromisso da família toda, sem repetição e sem "só adultos"', () => {
    expect(compromissoDoPedido({ titulo: 'A', dia: '2026-12-15', horaInicio: null, horaFim: null, local: null })).toEqual({
      titulo: 'A', dia: '2026-12-15', horaInicio: null, horaFim: null, local: null, repete: 'nao', repeteAte: null, soAdultos: false, paraTodos: true,
    })
  })
})

describe('validarPedidoDeExcluir e quem pode ser excluído', () => {
  it('aceita só um id válido, em minúsculas', () => {
    expect(validarPedidoDeExcluir({ compromissoId: ID.toUpperCase() })).toEqual({ ok: true, compromissoId: ID })
  })
  it('recusa id ruim, campo extra e corpo que não é objeto', () => {
    for (const v of [{ compromissoId: 'abc' }, { compromissoId: 1 }, {}, { compromissoId: ID, casaId: 'x' }, null, 'x', [ID]]) expect(validarPedidoDeExcluir(v).ok).toBe(false)
  })
  it('só compromisso com origem muse pode ser excluído pelo Muse', () => {
    expect(podeExcluirPeloMuse({ origem: 'muse' })).toBe(true)
    for (const o of [null, undefined, '', 'app', 'MUSE']) expect(podeExcluirPeloMuse({ origem: o })).toBe(false)
  })
})

describe('situação do pedido', () => {
  const vence = (h: number) => new Date(AGORA.getTime() + h * 3600_000).toISOString()
  it('pendente até vencer; no instante do vencimento já expirou', () => {
    expect(situacaoDoPedido({ expiraEm: vence(1), decisao: null }, AGORA)).toBe('pendente')
    expect(situacaoDoPedido({ expiraEm: AGORA.toISOString(), decisao: null }, AGORA)).toBe('expirado')
    expect(situacaoDoPedido({ expiraEm: vence(-1), decisao: null }, AGORA)).toBe('expirado')
  })
  it('decidido mantém a decisão, mesmo vencido', () => {
    expect(situacaoDoPedido({ expiraEm: vence(-5), decisao: 'confirmado' }, AGORA)).toBe('confirmado')
    expect(situacaoDoPedido({ expiraEm: vence(5), decisao: 'recusado' }, AGORA)).toBe('recusado')
  })
  it('data ilegível ou decisão desconhecida conta como expirado', () => {
    expect(situacaoDoPedido({ expiraEm: 'lixo', decisao: null }, AGORA)).toBe('expirado')
    expect(situacaoDoPedido({ expiraEm: vence(5), decisao: 'qualquer' as never }, AGORA)).toBe('expirado')
  })
})

describe('quem decide', () => {
  const pedido = { userId: 'celio', expiraEm: new Date(AGORA.getTime() + 3600_000).toISOString(), decisao: null as null }
  const base = { pedido, userId: 'celio', papel: 'adulto' as const, nivel: 'aal2' as const, agora: AGORA }
  it('o dono da chave, adulto, com segundo fator, decide', () => {
    expect(podeDecidirPedido(base)).toBe(true)
  })
  it('outra pessoa, mesmo adulta com 2º fator (a Giselle), não decide', () => {
    expect(podeDecidirPedido({ ...base, userId: 'giselle' })).toBe(false)
  })
  it('filho, tablet, papel desconhecido ou só senha não decidem', () => {
    for (const papel of ['filho', 'quadro', null] as const) expect(podeDecidirPedido({ ...base, papel })).toBe(false)
    expect(podeDecidirPedido({ ...base, nivel: 'aal1' })).toBe(false)
    expect(podeDecidirPedido({ ...base, nivel: null })).toBe(false)
    expect(podeDecidirPedido({ ...base, userId: null })).toBe(false)
  })
  it('pedido vencido ou já decidido não decide de novo', () => {
    expect(podeDecidirPedido({ ...base, pedido: { ...pedido, expiraEm: AGORA.toISOString() } })).toBe(false)
    expect(podeDecidirPedido({ ...base, pedido: { ...pedido, decisao: 'recusado' } })).toBe(false)
  })
})

describe('mesmo pedido repetido', () => {
  const dados = { titulo: 'Dentista', dia: '2026-12-15', horaInicio: '14:00', horaFim: null, local: null }
  const existente = { id: 'p1', acao: 'criar' as const, dados }
  it('acha o pedido igual de criar, sem diferenciar maiúsculas', () => {
    expect(acharPedidoIgual([existente], { acao: 'criar', dados: { ...dados, titulo: 'DENTISTA' } })?.id).toBe('p1')
  })
  it('qualquer diferença de dia, hora ou local é pedido novo', () => {
    expect(acharPedidoIgual([existente], { acao: 'criar', dados: { ...dados, dia: '2026-12-16' } })).toBeUndefined()
    expect(acharPedidoIgual([existente], { acao: 'criar', dados: { ...dados, horaInicio: '15:00' } })).toBeUndefined()
    expect(acharPedidoIgual([existente], { acao: 'criar', dados: { ...dados, local: 'Centro' } })).toBeUndefined()
  })
  it('criar e excluir nunca se confundem; excluir compara o id', () => {
    const exc = { id: 'p2', acao: 'excluir' as const, compromissoId: ID }
    expect(acharPedidoIgual([exc], { acao: 'excluir', compromissoId: ID.toUpperCase() })?.id).toBe('p2')
    expect(acharPedidoIgual([exc], { acao: 'excluir', compromissoId: '00000000-0000-4000-8000-000000000000' })).toBeUndefined()
    expect(acharPedidoIgual([existente], { acao: 'excluir', compromissoId: ID })).toBeUndefined()
  })
})
