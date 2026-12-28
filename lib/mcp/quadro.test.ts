import { describe, expect, it } from 'vitest'
import type { ItemCompra } from '@/lib/quadro/compras'
import type { Lembrete } from '@/lib/quadro/lembretes'
import type { Tarefa } from '@/lib/quadro/tarefas'
import { CAMPOS_DO_QUADRO, LEITURAS_DO_QUADRO, aplicarListaDoQuadro, comprasParaOClaude, lembretesParaOClaude, tarefasParaOClaude } from './quadro'

const HOJE = '2026-12-28'
const adultos = new Set(['eu', 'outra'])

const tarefa = (t: Partial<Tarefa>): Tarefa => ({ id: 't', responsavelId: 'eu', criadoPor: 'eu', titulo: 'Tarefa', materia: null, prazo: HOJE, repeteSemanal: false, privada: false, feitaEm: null, conferidaEm: null, ...t })
const lembrete = (l: Partial<Lembrete>): Lembrete => ({ id: 'l', responsavelId: 'eu', criadoPor: 'eu', titulo: 'Lembrete', dia: HOJE, ancora: HOJE, hora: null, repete: 'nao', daFamilia: false, feitoEm: null, ...l })

describe('lista branca do Quadro', () => {
  // Trava os campos: mudar exige mexer aqui, de propósito, na revisão.
  it('os campos são exatamente estes', () => {
    expect(CAMPOS_DO_QUADRO).toEqual({
      compras: ['id', 'nome', 'loja', 'quantidade', 'comprado'],
      tarefas: ['id', 'titulo', 'prazo', 'estado', 'repeteSemanal', 'minha'],
      lembretes: ['id', 'titulo', 'dia', 'hora', 'repete', 'daFamilia', 'estado', 'minha'],
    })
  })
  it('nenhum campo identifica pessoa', () => {
    const proibidos = ['responsavelId', 'criadoPor', 'compradoPor', 'userId', 'casaId', 'email', 'materia', 'privada']
    for (const l of LEITURAS_DO_QUADRO) for (const c of CAMPOS_DO_QUADRO[l]) expect(proibidos).not.toContain(c)
  })
  it('campo a mais ou valor aninhado é descartado', () => {
    expect(aplicarListaDoQuadro('compras', { id: '1', nome: 'Leite', loja: null, quantidade: null, comprado: false, compradoPor: 'eu', extra: { a: 1 } })).toEqual({ id: '1', nome: 'Leite', loja: null, quantidade: null, comprado: false })
  })
})

describe('compras', () => {
  it('sai sem quem comprou nem data', () => {
    const itens: ItemCompra[] = [{ id: '1', nome: 'Leite', loja: 'Mercado', quantidade: '2', comprado: true, compradoPor: 'outra', criadaEm: '2026-12-27T10:00:00Z' }]
    expect(comprasParaOClaude(itens)).toEqual([{ id: '1', nome: 'Leite', loja: 'Mercado', quantidade: '2', comprado: true }])
  })
})

describe('tarefas', () => {
  it('as minhas e as públicas de outro adulto saem, com estado', () => {
    const saida = tarefasParaOClaude([tarefa({ id: 'a' }), tarefa({ id: 'b', responsavelId: 'outra', prazo: '2026-12-20' })], { eu: 'eu', adultos, hoje: HOJE })
    expect(saida).toEqual([
      { id: 'a', titulo: 'Tarefa', prazo: HOJE, estado: 'a_fazer', repeteSemanal: false, minha: true },
      { id: 'b', titulo: 'Tarefa', prazo: '2026-12-20', estado: 'atrasada', repeteSemanal: false, minha: false },
    ])
  })
  it('tarefa de filho, do tablet ou de pessoa desconhecida não sai', () => {
    const saida = tarefasParaOClaude([tarefa({ id: 'f', responsavelId: 'filho' }), tarefa({ id: 'x', responsavelId: '' })], { eu: 'eu', adultos, hoje: HOJE })
    expect(saida).toEqual([])
  })
  it('privada de outro adulto não sai; a minha privada sai', () => {
    const saida = tarefasParaOClaude([tarefa({ id: 'p1', responsavelId: 'outra', privada: true }), tarefa({ id: 'p2', privada: true })], { eu: 'eu', adultos, hoje: HOJE })
    expect(saida.map((t) => t.id)).toEqual(['p2'])
  })
})

describe('lembretes', () => {
  it('os meus e os da família de adultos saem', () => {
    const saida = lembretesParaOClaude([lembrete({ id: 'a' }), lembrete({ id: 'b', responsavelId: 'outra', criadoPor: 'outra', daFamilia: true, feitoEm: '2026-12-28T09:00:00Z' })], { eu: 'eu', adultos, hoje: HOJE })
    expect(saida).toEqual([
      { id: 'a', titulo: 'Lembrete', dia: HOJE, hora: null, repete: 'nao', daFamilia: false, estado: 'a_fazer', minha: true },
      { id: 'b', titulo: 'Lembrete', dia: HOJE, hora: null, repete: 'nao', daFamilia: true, estado: 'feito', minha: false },
    ])
  })
  it('pessoal de outro adulto não sai', () => {
    expect(lembretesParaOClaude([lembrete({ id: 'x', responsavelId: 'outra', criadoPor: 'outra' })], { eu: 'eu', adultos, hoje: HOJE })).toEqual([])
  })
  it('lembrete de filho não sai, nem o que eu criei para ele nem o da família', () => {
    const saida = lembretesParaOClaude([lembrete({ id: 'f1', responsavelId: 'filho', criadoPor: 'eu' }), lembrete({ id: 'f2', responsavelId: 'filho', criadoPor: 'filho', daFamilia: true })], { eu: 'eu', adultos, hoje: HOJE })
    expect(saida).toEqual([])
  })
})
