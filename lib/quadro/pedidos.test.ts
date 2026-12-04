import { describe, expect, it } from 'vitest'
import { abertoOuConversa, compromissoDoPedido, decidirPedido, recadoParaOFilho, validarNovoPedido, validarRespostaDoAdulto, type RespostaDeAdulto } from './pedidos'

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
