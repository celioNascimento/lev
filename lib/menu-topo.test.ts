import { describe, expect, it } from 'vitest'
import { SECOES_MENU } from './menu-topo'

const itens = SECOES_MENU.flatMap((s) => s.itens)

describe('menu do topo', () => {
  it('começa por Início e por lançar à mão, sem título de seção, e depois vêm Ajustes e Dados', () => {
    expect(SECOES_MENU.map((s) => s.titulo)).toEqual([null, 'Ajustes', 'Dados'])
    expect(SECOES_MENU[0].itens.map((i) => i.rotulo)).toEqual(['Início', 'Lançar gasto ou entrada à mão'])
  })

  it('todo caminho é interno (começa com /) e não há dois itens iguais', () => {
    const caminhos = itens.flatMap((i) => (i.href ? [i.href] : []))
    for (const c of caminhos) expect(c.startsWith('/')).toBe(true)
    expect(new Set(caminhos).size).toBe(caminhos.length)
    expect(new Set(itens.map((i) => i.rotulo)).size).toBe(itens.length)
  })

  it('o que ainda não existe fica sem caminho e com uma nota', () => {
    const faltando = itens.filter((i) => i.href === null)
    expect(faltando.map((i) => i.rotulo)).toEqual(['Importar extratos'])
    for (const i of faltando) expect(i.nota).toBeTruthy()
  })
})
