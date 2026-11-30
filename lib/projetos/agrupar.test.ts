import { describe, expect, it } from 'vitest'
import { separarProjetos } from './agrupar'

const p = (id: string, status: 'planejando' | 'andando' | 'concluido' | 'cancelado') => ({ id, projeto: { status } })

describe('separarProjetos', () => {
  it('planejando e andando ficam em ativos; concluído e cancelado, em encerrados, na mesma ordem', () => {
    const r = separarProjetos([p('a', 'concluido'), p('b', 'andando'), p('c', 'cancelado'), p('d', 'planejando')])
    expect(r.ativos.map((x) => x.id)).toEqual(['b', 'd'])
    expect(r.encerrados.map((x) => x.id)).toEqual(['a', 'c'])
  })
  it('lista vazia devolve dois grupos vazios', () => {
    expect(separarProjetos([])).toEqual({ ativos: [], encerrados: [] })
  })
})
