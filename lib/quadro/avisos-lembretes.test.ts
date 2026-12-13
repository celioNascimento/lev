import { describe, expect, it } from 'vitest'
import type { MembroDaCasa } from './avisos-casa'
import { JANELA_DO_LEMBRETE_EM_MINUTOS, chaveDoLembrete, lembretesNaHora, type LembreteParaAvisar } from './avisos-lembretes'

const DIA = '2026-12-14'
const membros: MembroDaCasa[] = [
  { casaId: 'c1', userId: 'ana', papel: 'adulto' },
  { casaId: 'c1', userId: 'leo', papel: 'filho' },
  { casaId: 'c1', userId: 'tablet', papel: 'quadro' },
]
const lembrete = (o: Partial<LembreteParaAvisar['lembrete']> = {}, casaId = 'c1'): LembreteParaAvisar => ({
  casaId,
  lembrete: { id: 'l1', responsavelId: 'ana', titulo: 'Uniforme', dia: DIA, hora: '07:30', feitoEm: null, ...o },
})

describe('lembretesNaHora', () => {
  it('avisa o responsável quando a hora chega, com título e hora', () => {
    const r = lembretesNaHora([lembrete()], membros, { dia: DIA, hora: '07:30' })
    expect(r).toEqual([{ userId: 'ana', chave: chaveDoLembrete('l1', DIA), aviso: expect.objectContaining({ corpo: 'Lembrete: Uniforme, 7h30' }) }])
  })

  it('antes da hora não avisa', () => {
    expect(lembretesNaHora([lembrete()], membros, { dia: DIA, hora: '07:29' })).toEqual([])
  })

  it('segue avisando dentro da janela (cron atrasado) e para depois dela', () => {
    expect(lembretesNaHora([lembrete()], membros, { dia: DIA, hora: '07:59' })).toHaveLength(1)
    expect(JANELA_DO_LEMBRETE_EM_MINUTOS).toBe(30)
    expect(lembretesNaHora([lembrete()], membros, { dia: DIA, hora: '08:00' })).toEqual([])
  })

  it('a janela atravessa a meia-noite (23h50 avisa às 00h10 do dia seguinte)', () => {
    const l = lembrete({ hora: '23:50' })
    expect(lembretesNaHora([l], membros, { dia: '2026-12-15', hora: '00:10' })).toHaveLength(1)
    expect(lembretesNaHora([l], membros, { dia: '2026-12-15', hora: '00:20' })).toEqual([])
  })

  it('não avisa o que já foi feito, o que não tem hora e o de outro dia', () => {
    expect(lembretesNaHora([lembrete({ feitoEm: '2026-12-14T09:00:00Z' })], membros, { dia: DIA, hora: '07:30' })).toEqual([])
    expect(lembretesNaHora([lembrete({ hora: null })], membros, { dia: DIA, hora: '07:30' })).toEqual([])
    expect(lembretesNaHora([lembrete({ dia: '2026-12-15' })], membros, { dia: DIA, hora: '07:30' })).toEqual([])
  })

  it('filho recebe; tablet, quem saiu da casa e responsável de outra casa não', () => {
    expect(lembretesNaHora([lembrete({ responsavelId: 'leo' })], membros, { dia: DIA, hora: '07:30' }).map((a) => a.userId)).toEqual(['leo'])
    expect(lembretesNaHora([lembrete({ responsavelId: 'tablet' })], membros, { dia: DIA, hora: '07:30' })).toEqual([])
    expect(lembretesNaHora([lembrete({ responsavelId: 'saiu' })], membros, { dia: DIA, hora: '07:30' })).toEqual([])
    expect(lembretesNaHora([lembrete({}, 'outra')], membros, { dia: DIA, hora: '07:30' })).toEqual([])
  })

  it('na repetição a chave muda a cada vez (o dia avança), então avisa de novo na vez seguinte', () => {
    const a = lembretesNaHora([lembrete({ dia: '2026-12-14' })], membros, { dia: '2026-12-14', hora: '07:30' })[0]
    const b = lembretesNaHora([lembrete({ dia: '2026-12-21' })], membros, { dia: '2026-12-21', hora: '07:30' })[0]
    expect(a.chave).not.toBe(b.chave)
  })
})
