import { describe, expect, it } from 'vitest'
import { classificar } from './classificar'
import { contarIguais, sugerirTrecho } from './estabelecimento'
import { contemTrecho, trechoGenerico } from './trecho'
import type { TransacaoBruta } from './tipos'
import { validarTrecho } from './validar'

describe('contemTrecho (palavras inteiras)', () => {
  it('casa palavras completas, sem caixa, acento ou pontuação', () => {
    expect(contemTrecho('Zp*Padaria São João 2/3', 'padaria sao joao')).toBe(true)
    expect(contemTrecho('MERCADO  CONDOR', 'condor')).toBe(true)
  })
  it('não casa pedaço de outra palavra', () => {
    expect(contemTrecho('MERCADO MARCOS', 'mar')).toBe(false)
    expect(contemTrecho('Padaria Maxpan Centro', 'padariamaxpan')).toBe(false)
    expect(contemTrecho('SAO PAULO CAFE', 'sao')).toBe(true)
    expect(contemTrecho('SAOPAULO CAFE', 'sao')).toBe(false)
  })
  it('exige as palavras juntas e na ordem', () => {
    expect(contemTrecho('Pix|Maria Silva', 'maria silva')).toBe(true)
    expect(contemTrecho('Silva Maria', 'maria silva')).toBe(false)
    expect(contemTrecho('Maria Souza Silva', 'maria silva')).toBe(false)
  })
  it('trecho vazio não casa nada', () => { expect(contemTrecho('qualquer', '  ')).toBe(false) })
})

describe('trechoGenerico', () => {
  it('reconhece textos de extrato sem nome de estabelecimento', () => {
    expect(trechoGenerico('transferencia enviada pelo')).toBe(true)
    expect(trechoGenerico('Compra no débito')).toBe(true)
    expect(trechoGenerico('pix 123')).toBe(true)
    expect(trechoGenerico('padaria')).toBe(false)
    expect(trechoGenerico('tim s a')).toBe(false)
  })
  it('validarTrecho recusa o genérico', () => {
    expect(validarTrecho('Compra no débito').ok).toBe(false)
    expect(validarTrecho('Padaria Max').ok).toBe(true)
  })
})

describe('sugerirTrecho com separador "|"', () => {
  it('usa o nome depois do texto genérico do Pix', () => {
    expect(sugerirTrecho('Transferência enviada pelo Pix|MKS CONNECT COMUNICACAO E MULTIMIDIA LTDA')).toBe('mks connect comunicacao')
    expect(sugerirTrecho('Compra no débito|INFPAY* ADIRA MARIA SI')).toBe('infpay adira maria')
  })
  it('não sugere nada quando só há texto genérico', () => {
    expect(sugerirTrecho('Compra no débito')).toBe('')
    expect(sugerirTrecho('Transferência enviada pelo Pix')).toBe('')
  })
})

describe('contarIguais e classificar usam a mesma comparação', () => {
  const lista = [
    { id: '1', descricao: 'Transferência enviada pelo Pix|TIM S A' },
    { id: '2', descricao: 'Transferência enviada pelo Pix|Celio Roberto' },
    { id: '3', descricao: 'Transferência enviada pelo Pix|TIM S A' },
  ]
  it('conta só as realmente iguais', () => {
    expect(contarIguais(lista, 'tim s a')).toBe(2)
    expect(contarIguais(lista, 'transferencia enviada pelo')).toBe(0)
  })
  it('regra genérica já gravada não muda compras', () => {
    const t: TransacaoBruta = { id: 'x', descricao: 'Compra no débito|MERCADO X', valor: -10, tipo: 'DEBIT', data: '2026-11-10T15:00:00Z', categoria: 'Groceries', contaTipo: 'BANK' }
    expect(classificar(t, [{ contem: 'compra no debito', grupo: 'Outros' }]).porRegra).toBe(false)
    expect(classificar(t, [{ contem: 'mercado x', grupo: 'Outros' }]).porRegra).toBe(true)
  })
})
