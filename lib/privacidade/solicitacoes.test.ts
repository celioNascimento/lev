import { describe, expect, it } from 'vitest'
import {
  AVISO_PRAZO_DIAS,
  ERRO_RESPOSTA_ESTADO,
  ERRO_RESPOSTA_VAZIA,
  ERRO_SOLICITACAO_LONGA,
  ERRO_SOLICITACAO_TIPO,
  ERRO_SOLICITACAO_VAZIA,
  LIMITE_TEXTO,
  ORIENTACOES_SEM_PEDIDO,
  PRAZO_RESPOSTA_DIAS,
  TIPOS_DE_SOLICITACAO,
  VARIAVEL_DO_ENCARREGADO,
  dataCurta,
  diasParaOPrazo,
  ehEncarregado,
  estaEmAberto,
  ordenarFila,
  prazoDaSolicitacao,
  rotuloDoTipo,
  situacaoDoPrazo,
  validarPedido,
  validarResposta,
} from './solicitacoes'

const AGORA = new Date('2026-12-05T12:00:00Z')

describe('prazo', () => {
  it('é de 15 dias corridos, o mesmo do canal de privacidade', () => {
    expect(PRAZO_RESPOSTA_DIAS).toBe(15)
    expect(prazoDaSolicitacao(AGORA).toISOString()).toBe('2026-12-20T12:00:00.000Z')
  })
  it('conta os dias que faltam, arredondando para cima', () => {
    expect(diasParaOPrazo('2026-12-20T12:00:00Z', AGORA)).toBe(15)
    expect(diasParaOPrazo('2026-12-06T00:00:00Z', AGORA)).toBe(1)
    expect(diasParaOPrazo('2026-12-04T12:00:00Z', AGORA)).toBe(-1)
    expect(diasParaOPrazo('lixo', AGORA)).toBe(0)
  })
  it('destaca o que vence em breve e o que venceu', () => {
    expect(situacaoDoPrazo('2026-12-20T12:00:00Z', AGORA)).toBe('no_prazo')
    expect(situacaoDoPrazo(prazoDaSolicitacao(AGORA, AVISO_PRAZO_DIAS), AGORA)).toBe('vence_em_breve')
    expect(situacaoDoPrazo('2026-12-05T11:59:59Z', AGORA)).toBe('vencido')
  })
  it('mostra a data no fuso do Brasil', () => {
    expect(dataCurta('2026-12-06T01:00:00Z')).toBe('05/12/2026')
    expect(dataCurta('lixo')).toBe('')
  })
})

describe('tipos e orientações', () => {
  it('cada tipo tem texto e o rótulo volta pelo tipo', () => {
    for (const t of TIPOS_DE_SOLICITACAO) expect(rotuloDoTipo(t.tipo)).toBe(t.rotulo)
    expect(rotuloDoTipo('inexistente')).toBe('Pedido')
  })
  it('excluir a conta e retirar o banco não viram pedido: a tela resolve na hora', () => {
    expect(TIPOS_DE_SOLICITACAO.map((t) => t.tipo)).not.toContain('exclusao')
    expect(ORIENTACOES_SEM_PEDIDO.map((o) => o.href)).toEqual(['/excluir-conta', '/contas/configuracoes/adicionar-banco'])
  })
  it('em aberto = recebido ou em andamento', () => {
    expect(['aberta', 'em_andamento'].every(estaEmAberto)).toBe(true)
    expect(['atendida', 'negada'].some(estaEmAberto)).toBe(false)
  })
})

describe('validarPedido', () => {
  it('aceita e limpa o texto', () => {
    expect(validarPedido({ tipo: 'correcao', descricao: '  meu nome está errado  ' })).toEqual({ ok: true, dados: { tipo: 'correcao', descricao: 'meu nome está errado', emNomeDe: null } })
  })
  it('guarda de quem são os dados quando é um filho', () => {
    expect(validarPedido({ tipo: 'acesso', descricao: 'x', emNomeDe: ' f1 ' })).toMatchObject({ ok: true, dados: { emNomeDe: 'f1' } })
    expect(validarPedido({ tipo: 'acesso', descricao: 'x', emNomeDe: '' })).toMatchObject({ ok: true, dados: { emNomeDe: null } })
  })
  it('recusa tipo inválido, texto vazio e texto grande demais', () => {
    expect(validarPedido({ tipo: 'exclusao', descricao: 'x' })).toEqual({ ok: false, erro: ERRO_SOLICITACAO_TIPO })
    expect(validarPedido({ tipo: undefined, descricao: 'x' })).toEqual({ ok: false, erro: ERRO_SOLICITACAO_TIPO })
    expect(validarPedido({ tipo: 'acesso', descricao: '   ' })).toEqual({ ok: false, erro: ERRO_SOLICITACAO_VAZIA })
    expect(validarPedido({ tipo: 'acesso', descricao: 42 })).toEqual({ ok: false, erro: ERRO_SOLICITACAO_VAZIA })
    expect(validarPedido({ tipo: 'acesso', descricao: 'a'.repeat(LIMITE_TEXTO + 1) })).toEqual({ ok: false, erro: ERRO_SOLICITACAO_LONGA })
    expect(validarPedido({ tipo: 'acesso', descricao: 'a'.repeat(LIMITE_TEXTO) }).ok).toBe(true)
  })
})

describe('validarResposta', () => {
  it('resposta final exige texto; "em andamento" não', () => {
    expect(validarResposta({ id: 'p1', estado: 'atendida', resposta: '  pronto ' })).toEqual({ ok: true, dados: { id: 'p1', estado: 'atendida', resposta: 'pronto' } })
    expect(validarResposta({ id: 'p1', estado: 'negada', resposta: ' ' })).toEqual({ ok: false, erro: ERRO_RESPOSTA_VAZIA })
    expect(validarResposta({ id: 'p1', estado: 'em_andamento', resposta: '' })).toEqual({ ok: true, dados: { id: 'p1', estado: 'em_andamento', resposta: null } })
  })
  it('recusa situação inválida (inclusive voltar para "aberta") e pedido sem id', () => {
    expect(validarResposta({ id: 'p1', estado: 'aberta', resposta: 'x' })).toEqual({ ok: false, erro: ERRO_RESPOSTA_ESTADO })
    expect(validarResposta({ id: '', estado: 'atendida', resposta: 'x' }).ok).toBe(false)
  })
  it('recusa resposta grande demais', () => {
    expect(validarResposta({ id: 'p1', estado: 'atendida', resposta: 'a'.repeat(LIMITE_TEXTO + 1) })).toEqual({ ok: false, erro: ERRO_SOLICITACAO_LONGA })
  })
})

describe('ehEncarregado', () => {
  it('só a conta da variável de ambiente é o encarregado', () => {
    expect(ehEncarregado('u1', { [VARIAVEL_DO_ENCARREGADO]: 'u1' })).toBe(true)
    expect(ehEncarregado('u1', { [VARIAVEL_DO_ENCARREGADO]: ' u1 ' })).toBe(true)
    expect(ehEncarregado('u2', { [VARIAVEL_DO_ENCARREGADO]: 'u1' })).toBe(false)
  })
  it('sem a variável (ou vazia), ninguém é', () => {
    expect(ehEncarregado('u1', {})).toBe(false)
    expect(ehEncarregado('', { [VARIAVEL_DO_ENCARREGADO]: '' })).toBe(false)
    expect(ehEncarregado('u1', { [VARIAVEL_DO_ENCARREGADO]: '   ' })).toBe(false)
  })
})

describe('ordenarFila', () => {
  const p = (id: string, estado: string, prazoEm: string, respondidaEm: string | null = null) => ({ id, estado, prazoEm, respondidaEm })
  it('em aberto primeiro (prazo mais curto no topo), depois respondidos (mais recente primeiro)', () => {
    const fila = ordenarFila([
      p('a', 'atendida', '2026-12-10', '2026-12-02'),
      p('b', 'aberta', '2026-12-20'),
      p('c', 'em_andamento', '2026-12-08'),
      p('d', 'negada', '2026-12-09', '2026-12-04'),
    ])
    expect(fila.map((x) => x.id)).toEqual(['c', 'b', 'd', 'a'])
  })
  it('não muda a lista original', () => {
    const original = [p('a', 'atendida', '1', '1'), p('b', 'aberta', '2')]
    ordenarFila(original)
    expect(original.map((x) => x.id)).toEqual(['a', 'b'])
  })
})
