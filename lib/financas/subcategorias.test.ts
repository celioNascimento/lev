import { describe, expect, it } from 'vitest'
import { classificar } from './classificar'
import { gastosDaCategoria } from './gastos-categoria'
import { subDaCategoria, subcategoriasDoGrupo } from './subcategorias'
import type { TransacaoBruta } from './tipos'

const t = (id: string, descricao: string, valor: number, categoria: string | null): TransacaoBruta =>
  ({ id, descricao, valor, categoria, data: '2026-11-10T12:00:00Z', contaTipo: 'BANK' }) as TransacaoBruta

describe('subcategorias', () => {
  it('o banco informa Electricity -> Energia; sem categoria, nenhuma', () => {
    expect(subDaCategoria('Electricity')).toBe('Energia')
    expect(subDaCategoria(null)).toBeNull()
    expect(subDaCategoria('Algo desconhecido')).toBeNull()
  })
  it('sugestões do grupo + as criadas pela pessoa, sem repetir', () => {
    const l = subcategoriasDoGrupo('Casa e contas', [{ grupo: 'Casa e contas', sub: 'Jardim' }, { grupo: 'Casa e contas', sub: 'Energia' }, { grupo: 'Saúde', sub: 'Dentista' }])
    expect(l).toContain('Condomínio')
    expect(l).toContain('Jardim')
    expect(l.filter((x) => x === 'Energia')).toHaveLength(1)
    expect(l).not.toContain('Dentista')
    expect(subcategoriasDoGrupo('Lazer')).toEqual([])
  })
  it('a regra da pessoa vale mais que a do banco; mudar de grupo descarta a sub do banco', () => {
    const luz = t('1', 'CEMIG', -200, 'Electricity')
    expect(classificar(luz).sub).toBe('Energia')
    expect(classificar(luz, [{ grupo: classificar(luz).grupo, contem: 'cemig', sub: 'Luz da casa' }]).sub).toBe('Luz da casa')
    expect(classificar(luz, [{ grupo: 'Outro grupo', contem: 'cemig' }]).sub).toBeNull()
    expect(classificar(luz, [{ grupo: classificar(luz).grupo, contem: 'cemig' }]).sub).toBe('Energia')
  })
  it('a tela da categoria divide por subcategoria, maior primeiro e "sem sub" por último', () => {
    const regras = [{ grupo: 'Casa e contas', contem: 'condominio', sub: 'Condomínio' }]
    const lista = [t('1', 'CEMIG', -200, 'Electricity'), t('2', 'Condominio Alfa', -500, null), t('3', 'Ferragem', -50, null)]
    const grupo = classificar(lista[0], regras).grupo
    const regras2 = [...regras, { grupo, contem: 'ferragem' }, { grupo, contem: 'condominio', sub: 'Condomínio' }]
    const r = gastosDaCategoria(lista, '2026-11', grupo, regras2)
    expect(r.porSub.map((x) => x.sub)).toEqual(['Condomínio', 'Energia', null])
    expect(r.porSub.reduce((a, x) => a + x.total, 0)).toBeCloseTo(r.total, 2)
  })
})
