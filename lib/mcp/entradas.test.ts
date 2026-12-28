import { describe, expect, it } from 'vitest'
import {
  ERRO_CAMPO_A_MAIS,
  ERRO_COMPRADO,
  ERRO_ENTRADA_INVALIDA,
  ERRO_ID,
  camposConhecidos,
  podeMarcarComoFeito,
  validarAdicionarItem,
  validarCriarLembrete,
  validarCriarTarefa,
  validarMarcarFeito,
  validarMarcarItem,
} from './entradas'

const HOJE = '2026-12-28'
const ID = '3f2a9c1e-5b7d-4e8f-9a0b-1c2d3e4f5a6b'

describe('campos conhecidos', () => {
  it('recusa ferramenta desconhecida, entrada que não é objeto e campo a mais', () => {
    expect(camposConhecidos('apagar_tudo', {})).toEqual({ ok: false, erro: ERRO_ENTRADA_INVALIDA })
    for (const e of [null, 'texto', 1, [], undefined]) expect(camposConhecidos('adicionar_item_de_compra', e)).toEqual({ ok: false, erro: ERRO_ENTRADA_INVALIDA })
    expect(camposConhecidos('adicionar_item_de_compra', { nome: 'Leite', casaId: 'x' })).toEqual({ ok: false, erro: ERRO_CAMPO_A_MAIS })
  })
})

describe('lista de compras', () => {
  it('adiciona com loja e quantidade opcionais, sem letras invisíveis', () => {
    expect(validarAdicionarItem({ nome: '  Leite\u200b integral ', loja: 'Mercado', quantidade: '2 caixas' })).toEqual({ ok: true, valor: { nome: 'Leite integral', loja: 'Mercado', quantidade: '2 caixas' } })
    expect(validarAdicionarItem({ nome: 'Pão' })).toEqual({ ok: true, valor: { nome: 'Pão', loja: null, quantidade: null } })
  })
  it('recusa sem nome, nome longo e campo a mais', () => {
    expect(validarAdicionarItem({ nome: '' }).ok).toBe(false)
    expect(validarAdicionarItem({ nome: 'x'.repeat(81) }).ok).toBe(false)
    expect(validarAdicionarItem({ nome: 'Pão', comprado: true })).toEqual({ ok: false, erro: ERRO_CAMPO_A_MAIS })
  })
  it('marcar exige id válido e comprado booleano', () => {
    expect(validarMarcarItem({ id: ID.toUpperCase(), comprado: true })).toEqual({ ok: true, valor: { id: ID, comprado: true } })
    expect(validarMarcarItem({ id: 'abc', comprado: true })).toEqual({ ok: false, erro: ERRO_ID })
    expect(validarMarcarItem({ id: ID, comprado: 'sim' })).toEqual({ ok: false, erro: ERRO_COMPRADO })
    expect(validarMarcarItem({ id: ID })).toEqual({ ok: false, erro: ERRO_COMPRADO })
  })
})

describe('tarefa', () => {
  it('cria pública, sem matéria, para a própria pessoa', () => {
    expect(validarCriarTarefa({ titulo: 'Levar o carro', prazo: '2026-12-30' }, HOJE)).toEqual({ ok: true, valor: { titulo: 'Levar o carro', prazo: '2026-12-30', repeteSemanal: false, materia: null, privada: false } })
    expect(validarCriarTarefa({ titulo: 'Lixo', prazo: HOJE, repeteSemanal: true }, HOJE)).toMatchObject({ ok: true, valor: { repeteSemanal: true } })
  })
  it('recusa prazo passado, responsável, matéria e privada', () => {
    expect(validarCriarTarefa({ titulo: 'X', prazo: '2026-12-27' }, HOJE).ok).toBe(false)
    expect(validarCriarTarefa({ titulo: 'X', prazo: HOJE, responsavelId: ID }, HOJE)).toEqual({ ok: false, erro: ERRO_CAMPO_A_MAIS })
    expect(validarCriarTarefa({ titulo: 'X', prazo: HOJE, materia: 'Mat' }, HOJE)).toEqual({ ok: false, erro: ERRO_CAMPO_A_MAIS })
    expect(validarCriarTarefa({ titulo: 'X', prazo: HOJE, privada: true }, HOJE)).toEqual({ ok: false, erro: ERRO_CAMPO_A_MAIS })
  })
  it('repeteSemanal estranho recusa (não vira falso calado)', () => {
    expect(validarCriarTarefa({ titulo: 'X', prazo: HOJE, repeteSemanal: 'sim' }, HOJE)).toEqual({ ok: false, erro: ERRO_ENTRADA_INVALIDA })
  })
})

describe('lembrete', () => {
  it('cria com hora, repetição e da família opcionais', () => {
    expect(validarCriarLembrete({ titulo: 'Remédio do gato', dia: HOJE, hora: '20:00', repete: 'semanal', daFamilia: true }, HOJE)).toEqual({
      ok: true,
      valor: { titulo: 'Remédio do gato', dia: HOJE, hora: '20:00', repete: 'semanal', daFamilia: true },
    })
    expect(validarCriarLembrete({ titulo: 'Pagar a luz', dia: '2027-01-05' }, HOJE)).toEqual({ ok: true, valor: { titulo: 'Pagar a luz', dia: '2027-01-05', hora: null, repete: 'nao', daFamilia: false } })
  })
  it('recusa dia passado, hora inválida, repetição desconhecida, responsável e daFamilia estranho', () => {
    expect(validarCriarLembrete({ titulo: 'X', dia: '2026-12-01' }, HOJE).ok).toBe(false)
    expect(validarCriarLembrete({ titulo: 'X', dia: HOJE, hora: '25:00' }, HOJE).ok).toBe(false)
    expect(validarCriarLembrete({ titulo: 'X', dia: HOJE, repete: 'diario' }, HOJE).ok).toBe(false)
    expect(validarCriarLembrete({ titulo: 'X', dia: HOJE, responsavelId: ID }, HOJE)).toEqual({ ok: false, erro: ERRO_CAMPO_A_MAIS })
    expect(validarCriarLembrete({ titulo: 'X', dia: HOJE, daFamilia: 'sim' }, HOJE)).toEqual({ ok: false, erro: ERRO_ENTRADA_INVALIDA })
  })
})

describe('marcar como feito', () => {
  it('exige id válido e nada além dele', () => {
    expect(validarMarcarFeito('marcar_tarefa_feita', { id: ID })).toEqual({ ok: true, valor: { id: ID } })
    expect(validarMarcarFeito('marcar_lembrete_feito', { id: '1' })).toEqual({ ok: false, erro: ERRO_ID })
    expect(validarMarcarFeito('marcar_lembrete_feito', { id: ID, feito: true })).toEqual({ ok: false, erro: ERRO_CAMPO_A_MAIS })
  })
  it('só o que é da própria pessoa', () => {
    expect(podeMarcarComoFeito({ responsavelId: 'eu' }, 'eu')).toBe(true)
    expect(podeMarcarComoFeito({ responsavelId: 'outra' }, 'eu')).toBe(false)
    expect(podeMarcarComoFeito({ responsavelId: null }, 'eu')).toBe(false)
    expect(podeMarcarComoFeito({ responsavelId: '' }, '')).toBe(false)
  })
})
