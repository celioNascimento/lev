import { describe, expect, it } from 'vitest'
import { montarPainel } from './painel'
import type { TransacaoBruta } from './tipos'

const t = (id: string, valor: number, data: string, categoria: string | null, descricao = 'X'): TransacaoBruta => ({
  id, descricao, valor, tipo: 'DEBIT', data, categoria, contaTipo: 'BANK',
})

describe('montarPainel', () => {
  const dados = [
    t('a', -100, '2026-11-05T15:00:00Z', 'Groceries'),
    t('b', -60, '2026-10-05T15:00:00Z', 'Groceries'),
    t('c', -30, '2026-11-06T15:00:00Z', null, 'MISTERIO LTDA'),
  ]
  it('compara cada grupo com o mês anterior', () => {
    const p = montarPainel(dados, '2026-11')
    expect(p.linhas.find((l) => l.grupo === 'Mercado')).toMatchObject({ total: 100, anterior: 60 })
    expect(p.mesAnteriorTemDados).toBe(true)
  })
  it('lista para revisar com valor positivo', () => {
    expect(montarPainel(dados, '2026-11').revisar).toEqual([{ id: 'c', descricao: 'MISTERIO LTDA', valor: 30, nota: null }])
  })
  it('sem mês anterior, avisa que não há o que comparar', () => {
    expect(montarPainel(dados, '2026-10').mesAnteriorTemDados).toBe(false)
  })
})
