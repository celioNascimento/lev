import { describe, expect, it } from 'vitest'
import { abertoOuConversa, compromissoDoPedido, criaCompromisso, decidirPedido, ERRO_ALVO, recadoParaOFilho, validarNovoPedido, validarPedidoDeAlteracao, validarRespostaDoAdulto, type AlvoDoPedido, type RespostaDeAdulto } from './pedidos'

const HOJE = '2026-12-04'
const R = (userId: string, decisao: 'pode' | 'nao_pode', recado: string | null = null): RespostaDeAdulto => ({ userId, decisao, recado })

describe('validarNovoPedido', () => {
  it('aceita o mínimo e limpa os textos', () => {
    expect(validarNovoPedido({ titulo: '  Aniversário  do João ', dia: '2026-12-12' }, HOJE)).toEqual({
      ok: true, valor: { titulo: 'Aniversário do João', dia: '2026-12-12', horaInicio: null, local: null, recado: null },
    })
  })
  it('hoje vale; dia passado, dia que não existe e título vazio não', () => {
    expect(validarNovoPedido({ titulo: 'a', dia: HOJE }, HOJE).ok).toBe(true)
    expect(validarNovoPedido({ titulo: 'a', dia: '2026-12-03' }, HOJE).ok).toBe(false)
    expect(validarNovoPedido({ titulo: 'a', dia: '2026-02-30' }, HOJE).ok).toBe(false)
    expect(validarNovoPedido({ titulo: ' ', dia: '2026-12-12' }, HOJE).ok).toBe(false)
  })
  it('confere hora, local e recado', () => {
    expect(validarNovoPedido({ titulo: 'a', dia: '2026-12-12', horaInicio: '24:00' }, HOJE).ok).toBe(false)
    expect(validarNovoPedido({ titulo: 'a', dia: '2026-12-12', horaInicio: '15:00', local: 'Casa do João', recado: 'Volto às 18h' }, HOJE)).toMatchObject({ ok: true })
    expect(validarNovoPedido({ titulo: 'a', dia: '2026-12-12', local: 'a'.repeat(81) }, HOJE).ok).toBe(false)
    expect(validarNovoPedido({ titulo: 'a', dia: '2026-12-12', recado: 'a'.repeat(141) }, HOJE).ok).toBe(false)
  })
})

describe('validarRespostaDoAdulto', () => {
  it('aceita pode e não pode, com recado limpo', () => {
    expect(validarRespostaDoAdulto({ decisao: 'pode', recado: '  volta  cedo ' })).toEqual({ ok: true, valor: { decisao: 'pode', recado: 'volta cedo' } })
    expect(validarRespostaDoAdulto({ decisao: 'nao_pode' })).toEqual({ ok: true, valor: { decisao: 'nao_pode', recado: null } })
  })
  it('recusa decisão inválida e recado longo', () => {
    expect(validarRespostaDoAdulto({ decisao: 'talvez' }).ok).toBe(false)
    expect(validarRespostaDoAdulto({ decisao: 'pode', recado: 'a'.repeat(141) }).ok).toBe(false)
  })
})

describe('decidirPedido', () => {
  const adultos = ['ana', 'beto']
  it('sem resposta, segue aberto', () => {
    expect(decidirPedido(adultos, ['ana', 'beto'], [])).toEqual({ situacao: 'aberto', faltamVer: [] })
  })
  it('um respondeu mas o outro ainda não viu: segue aberto e diz quem falta ver', () => {
    expect(decidirPedido(adultos, ['ana'], [R('ana', 'pode')])).toEqual({ situacao: 'aberto', faltamVer: ['beto'] })
  })
  it('os dois viram e um disse Pode: aprovado', () => {
    expect(decidirPedido(adultos, ['ana', 'beto'], [R('ana', 'pode')]).situacao).toBe('aprovado')
  })
  it('os dois viram e um disse Não pode: negado', () => {
    expect(decidirPedido(adultos, ['ana', 'beto'], [R('beto', 'nao_pode')]).situacao).toBe('negado')
  })
  it('os dois responderam igual', () => {
    expect(decidirPedido(adultos, ['ana', 'beto'], [R('ana', 'pode'), R('beto', 'pode')]).situacao).toBe('aprovado')
    expect(decidirPedido(adultos, ['ana', 'beto'], [R('ana', 'nao_pode'), R('beto', 'nao_pode')]).situacao).toBe('negado')
  })
  it('respostas diferentes: os adultos precisam conversar', () => {
    expect(decidirPedido(adultos, ['ana', 'beto'], [R('ana', 'pode'), R('beto', 'nao_pode')]).situacao).toBe('conversar')
  })
  it('quando um muda a resposta, deixa de haver conflito', () => {
    expect(decidirPedido(adultos, ['ana', 'beto'], [R('ana', 'nao_pode'), R('beto', 'nao_pode')]).situacao).toBe('negado')
  })
  it('resposta de quem não viu ou não é adulto não conta', () => {
    expect(decidirPedido(adultos, ['ana', 'beto'], [R('leo', 'pode')]).situacao).toBe('aberto')
    expect(decidirPedido(['ana'], ['ana'], [R('estranho', 'pode')]).situacao).toBe('aberto')
  })
  it('casa com um adulto só: basta ele ver e responder', () => {
    expect(decidirPedido(['ana'], ['ana'], [R('ana', 'pode')]).situacao).toBe('aprovado')
  })
  it('sem adultos nunca decide', () => {
    expect(decidirPedido([], [], [R('ana', 'pode')]).situacao).toBe('aberto')
  })
})

describe('recado, compromisso e rótulos', () => {
  it('recadoParaOFilho pega o último recado escrito', () => {
    expect(recadoParaOFilho([R('ana', 'pode', 'divirta-se'), R('beto', 'pode', null)])).toBe('divirta-se')
    expect(recadoParaOFilho([R('ana', 'pode', 'a'), R('beto', 'pode', 'b')])).toBe('b')
    expect(recadoParaOFilho([R('ana', 'pode')])).toBeNull()
  })
  it('compromissoDoPedido não é da casa toda nem só de adultos', () => {
    expect(compromissoDoPedido({ titulo: 'Aniversário', dia: '2026-12-12', horaInicio: '15:00', local: 'João' })).toEqual({
      titulo: 'Aniversário', dia: '2026-12-12', horaInicio: '15:00', horaFim: null, local: 'João', repete: 'nao', repeteAte: null, soAdultos: false, paraTodos: false,
    })
  })
  it('abertoOuConversa', () => {
    expect(abertoOuConversa('aberto')).toBe(true)
    expect(abertoOuConversa('conversar')).toBe(true)
    expect(abertoOuConversa('aprovado')).toBe(false)
    expect(abertoOuConversa('negado')).toBe(false)
  })
})

describe('validarPedidoDeAlteracao', () => {
  const ALVO: AlvoDoPedido = { id: 'c1', titulo: 'Dentista', dia: '2026-12-10', filhos: ['miguel', 'davi'] }
  const pedir = (e: Parameters<typeof validarPedidoDeAlteracao>[0], o: { alvo?: AlvoDoPedido | null; filho?: string; liberado?: boolean } = {}) =>
    validarPedidoDeAlteracao(e, o.alvo === undefined ? ALVO : o.alvo, o.filho ?? 'miguel', o.liberado ?? true, HOJE)

  it('mudar: pede o novo dia, com hora e local opcionais, e guarda o título do compromisso', () => {
    expect(pedir({ tipo: 'mudar', dia: '2026-12-11', horaInicio: '15:30', local: ' Clínica  Sorriso ', recado: ' tenho prova ' })).toEqual({
      ok: true,
      valor: { tipo: 'mudar', alvoId: 'c1', alvoTitulo: 'Dentista', titulo: 'Dentista', dia: '2026-12-11', horaInicio: '15:30', local: 'Clínica Sorriso', recado: 'tenho prova' },
    })
    expect(pedir({ tipo: 'mudar', dia: '2026-12-11' })).toMatchObject({ ok: true, valor: { horaInicio: null, local: null, recado: null } })
  })
  it('mudar: sem novo dia, dia que não existe ou passado, hora ruim e textos longos são recusados', () => {
    for (const e of [{ tipo: 'mudar' }, { tipo: 'mudar', dia: '2026-02-31' }, { tipo: 'mudar', dia: '2026-12-03' }, { tipo: 'mudar', dia: '2026-12-11', horaInicio: '25:00' }, { tipo: 'mudar', dia: '2026-12-11', local: 'x'.repeat(81) }, { tipo: 'mudar', dia: '2026-12-11', recado: 'x'.repeat(141) }]) {
      expect(pedir(e).ok, JSON.stringify(e)).toBe(false)
    }
    expect(pedir({ tipo: 'mudar', dia: HOJE }).ok).toBe(true)
  })
  it('cancelar: vale o dia da ocorrência que ele viu, ou o dia do compromisso; sem hora nem local', () => {
    expect(pedir({ tipo: 'cancelar', dia: '2026-12-17', horaInicio: '10:00', local: 'x' })).toEqual({
      ok: true,
      valor: { tipo: 'cancelar', alvoId: 'c1', alvoTitulo: 'Dentista', titulo: 'Dentista', dia: '2026-12-17', horaInicio: null, local: null, recado: null },
    })
    expect(pedir({ tipo: 'cancelar' })).toMatchObject({ ok: true, valor: { dia: '2026-12-10' } })
  })
  it('cancelar: compromisso que já passou é recusado', () => {
    expect(pedir({ tipo: 'cancelar' }, { alvo: { ...ALVO, dia: '2026-11-30' } }).ok).toBe(false)
    expect(pedir({ tipo: 'cancelar', dia: '2026-12-20' }, { alvo: { ...ALVO, dia: '2026-11-30' } }).ok).toBe(true)
  })
  it('tipo inválido (inclusive "novo") é recusado', () => {
    for (const tipo of [undefined, 'novo', 'apagar', 42, null]) expect(pedir({ tipo, dia: '2026-12-11' }).ok, String(tipo)).toBe(false)
  })
  it('compromisso inexistente, de outro filho ou não liberado responde igual: não encontrado', () => {
    for (const o of [{ alvo: null }, { filho: 'outro' }, { liberado: false }]) {
      expect(pedir({ tipo: 'mudar', dia: '2026-12-11' }, o)).toEqual({ ok: false, erro: ERRO_ALVO })
    }
  })
})

describe('criaCompromisso', () => {
  it('só o pedido novo (ou antigo, sem tipo) vira compromisso quando aprovado', () => {
    expect(criaCompromisso({})).toBe(true)
    expect(criaCompromisso({ tipo: 'novo' })).toBe(true)
    expect(criaCompromisso({ tipo: 'mudar' })).toBe(false)
    expect(criaCompromisso({ tipo: 'cancelar' })).toBe(false)
  })
})
