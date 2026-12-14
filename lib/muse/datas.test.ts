import { describe, expect, it } from 'vitest'
import { ANTECEDENCIA_DO_PRESENTE_NO_MUSE, datasParaOMuse } from './datas'
import { CAMPOS_DO_MUSE } from './lista-branca'

const HOJE = '2026-12-13'
const adultos = [
  { userId: 'eu', nome: 'Célio', data: { dia: 14, mes: 12, ano: 1985 } },
  { userId: 'gih', nome: 'Gih', data: { dia: 20, mes: 12, ano: 1988 } },
  { userId: 'sem', nome: 'Sem data', data: null },
]

describe('datasParaOMuse', () => {
  it('traz o aniversário do outro adulto e o casamento, do mais próximo ao mais distante, sem o meu', () => {
    const r = datasParaOMuse({ adultos, casamento: { dia: 8, mes: 1, ano: 2012 }, userId: 'eu', hoje: HOJE })
    expect(r.map((i) => i.titulo)).toEqual(['Aniversário de Gih', 'Aniversário de casamento'])
    expect(r[0]).toMatchObject({ tipo: 'aniversario', dia: '2026-12-20', faltam: 7, lembrarPresente: true })
    expect(r[1]).toMatchObject({ tipo: 'casamento', dia: '2027-01-08', faltam: 26, lembrarPresente: false })
  })
  it('cada item sai só com os campos da lista branca, sem ano nem idade', () => {
    for (const i of datasParaOMuse({ adultos, casamento: { dia: 8, mes: 1, ano: 2012 }, userId: 'eu', hoje: HOJE })) {
      expect(Object.keys(i).sort()).toEqual([...CAMPOS_DO_MUSE.datas].sort())
      expect(JSON.stringify(i)).not.toMatch(/1988|2012|userId|gih/)
    }
  })
  it('lembrarPresente só vale para aniversário a até 30 dias', () => {
    const longe = [{ userId: 'gih', nome: 'Gih', data: { dia: 20, mes: 2, ano: null } }]
    expect(datasParaOMuse({ adultos: longe, casamento: null, userId: 'eu', hoje: HOJE })[0].lembrarPresente).toBe(false)
    const noLimite = [{ userId: 'gih', nome: 'Gih', data: { dia: 12, mes: 1, ano: null } }] // 30 dias
    const r = datasParaOMuse({ adultos: noLimite, casamento: null, userId: 'eu', hoje: HOJE })
    expect(r[0].faltam).toBe(ANTECEDENCIA_DO_PRESENTE_NO_MUSE)
    expect(r[0].lembrarPresente).toBe(true)
  })
  it('sem datas cadastradas, devolve lista vazia', () => {
    expect(datasParaOMuse({ adultos: [adultos[2]], casamento: null, userId: 'eu', hoje: HOJE })).toEqual([])
  })
  it('adulto sem nome vira texto genérico', () => {
    const r = datasParaOMuse({ adultos: [{ userId: 'x', nome: ' ', data: { dia: 14, mes: 12, ano: null } }], casamento: null, userId: 'eu', hoje: HOJE })
    expect(r[0].titulo).toBe('Aniversário de um adulto da família')
  })
  it('no dia, faltam 0', () => {
    const r = datasParaOMuse({ adultos: [{ userId: 'x', nome: 'Gih', data: { dia: 13, mes: 12, ano: null } }], casamento: null, userId: 'eu', hoje: HOJE })
    expect(r[0]).toMatchObject({ faltam: 0, dia: '2026-12-13' })
  })
})
