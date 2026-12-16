import { describe, expect, it } from 'vitest'
import { fraseDoRegistro, podeMudarParaAdulto, podeMudarPermissao, podeRemover, type MembroGestao } from './gestao'

const g1: MembroGestao = { userId: 'g1', nome: 'Ana', papel: 'adulto', podeGerir: true }
const g2: MembroGestao = { userId: 'g2', nome: 'Beto', papel: 'adulto', podeGerir: true }
const ad: MembroGestao = { userId: 'ad', nome: 'Caio', papel: 'adulto', podeGerir: false }
const fi: MembroGestao = { userId: 'fi', nome: 'Léo', papel: 'filho', podeGerir: false }
const tab: MembroGestao = { userId: 'tab', nome: 'Sala', papel: 'quadro', podeGerir: false }

describe('podeRemover', () => {
  it('ninguém remove a si mesmo', () => expect(podeRemover('g1', g1, [g1, g2])).toBe(false))
  it('remove adulto comum, filho e tablet', () => {
    for (const a of [ad, fi, tab]) expect(podeRemover('g1', a, [g1, ad, fi, tab])).toBe(true)
  })
  it('não remove o último adulto autorizado', () => expect(podeRemover('ad', g1, [g1, ad])).toBe(false))
  it('remove um autorizado quando há outro', () => expect(podeRemover('g1', g2, [g1, g2])).toBe(true))
})

describe('mudanças', () => {
  it('só filho passa a adulto', () => {
    expect(podeMudarParaAdulto(fi)).toBe(true)
    expect(podeMudarParaAdulto(ad)).toBe(false)
    expect(podeMudarParaAdulto(tab)).toBe(false)
    expect(podeMudarParaAdulto({ ...fi, dormente: true })).toBe(false)
  })
  it('permissão só entre adultos e nunca na própria', () => {
    expect(podeMudarPermissao('g1', ad)).toBe(true)
    expect(podeMudarPermissao('g1', g1)).toBe(false)
    expect(podeMudarPermissao('g1', fi)).toBe(false)
  })
})

describe('fraseDoRegistro', () => {
  it('escreve quem fez o quê', () => {
    const e = { id: '1', atorId: 'g1', alvoNome: 'Léo', acao: 'removeu_membro', detalhe: null, criadoEm: '' }
    expect(fraseDoRegistro(e, 'Ana')).toBe('Ana tirou da família Léo')
    expect(fraseDoRegistro(e, null)).toBe('Alguém tirou da família Léo')
  })
})
