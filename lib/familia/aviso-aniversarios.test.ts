import { describe, expect, it } from 'vitest'
import { montarAvisosDeAniversarios, type CasaParaAvisar } from './aviso-aniversarios'

const HOJE = '2026-12-05'
const casa = (o: Partial<CasaParaAvisar> = {}): CasaParaAvisar => ({
  casaId: 'c1',
  casamento: null,
  pessoas: [
    { userId: 'pai', nome: 'Célio', papel: 'adulto', data: null },
    { userId: 'mae', nome: 'Gih', papel: 'adulto', data: null },
    { userId: 'filha', nome: 'Ana', papel: 'filho', data: null },
    { userId: 'tablet', nome: null, papel: 'quadro', data: null },
  ],
  ...o,
})
const comData = (userId: string, data: { dia: number; mes: number }) => (c: CasaParaAvisar): CasaParaAvisar => ({ ...c, pessoas: c.pessoas.map((p) => (p.userId === userId ? { ...p, data: { ...data, ano: 1990 } } : p)) })

describe('montarAvisosDeAniversarios', () => {
  it('no dia: avisa todos da casa (adultos e filho), menos o aniversariante e o tablet', () => {
    const r = montarAvisosDeAniversarios([comData('mae', { dia: 5, mes: 12 })(casa())], HOJE)
    expect(r).toHaveLength(1)
    expect(r[0].userIds.sort()).toEqual(['filha', 'pai'])
    expect(r[0].aviso.corpo).toBe('Hoje é aniversário de Gih.')
  })

  it('7 dias antes: só adultos, com o lembrete do presente', () => {
    const r = montarAvisosDeAniversarios([comData('filha', { dia: 12, mes: 12 })(casa())], HOJE)
    expect(r[0].userIds.sort()).toEqual(['mae', 'pai'])
    expect(r[0].aviso.corpo).toBe('Faltam 7 dias para o aniversário de Ana. Que tal pensar no presente?')
  })

  it('não avisa fora da janela e nunca leva a idade', () => {
    expect(montarAvisosDeAniversarios([comData('mae', { dia: 20, mes: 12 })(casa())], HOJE)).toEqual([])
    const r = montarAvisosDeAniversarios([comData('mae', { dia: 5, mes: 12 })(casa())], HOJE)
    expect(r[0].aviso.corpo).not.toMatch(/\d|anos/)
  })

  it('casamento: só adultos, no dia e antes', () => {
    const r = montarAvisosDeAniversarios([casa({ casamento: { dia: 8, mes: 12, ano: 2012 } })], HOJE)
    expect(r).toHaveLength(1)
    expect(r[0].userIds.sort()).toEqual(['mae', 'pai'])
    expect(r[0].aviso.corpo).toBe('Faltam 3 dias para o aniversário de casamento.')
    expect(montarAvisosDeAniversarios([casa({ casamento: { dia: 5, mes: 12, ano: null } })], HOJE)[0].aviso.corpo).toBe('Hoje é o aniversário de casamento.')
  })

  it('casamento: avisa também 30 e 14 dias antes, e não nos dias entre 8 e 29', () => {
    const casaCom = (dia: number, mes: number) => casa({ casamento: { dia, mes, ano: 2012 } })
    expect(montarAvisosDeAniversarios([casaCom(4, 1)], HOJE)).toHaveLength(1) // 30 dias
    expect(montarAvisosDeAniversarios([casaCom(4, 1)], HOJE)[0].aviso.corpo).toBe('Faltam 30 dias para o aniversário de casamento.')
    expect(montarAvisosDeAniversarios([casaCom(19, 12)], HOJE)[0].aviso.corpo).toBe('Faltam 14 dias para o aniversário de casamento.')
    for (const [d, m] of [[3, 1], [5, 1], [18, 12], [20, 12], [13, 12], [24, 12]] as const) expect(montarAvisosDeAniversarios([casaCom(d, m)], HOJE)).toHaveLength(0)
  })

  it('casamento: aos 30 e 14 dias só os adultos recebem', () => {
    const r = montarAvisosDeAniversarios([casa({ casamento: { dia: 19, mes: 12, ano: null } })], HOJE)
    expect(r[0].userIds.sort()).toEqual(['mae', 'pai'])
  })

  it('a tag é única por pessoa e dia (um aviso não substitui o outro)', () => {
    const c = comData('filha', { dia: 5, mes: 12 })(comData('mae', { dia: 5, mes: 12 })(casa()))
    const tags = montarAvisosDeAniversarios([c], HOJE).map((a) => a.aviso.tag)
    expect(new Set(tags).size).toBe(2)
  })

  it('casa sem destinatário não gera aviso', () => {
    const sozinho = casa({ pessoas: [{ userId: 'pai', nome: 'Célio', papel: 'adulto', data: { dia: 5, mes: 12, ano: null } }] })
    expect(montarAvisosDeAniversarios([sozinho], HOJE)).toEqual([])
  })
})
