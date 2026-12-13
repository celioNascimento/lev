import { describe, expect, it, vi } from 'vitest'
import type { MembroDaCasa } from '@/lib/quadro/avisos-casa'
import type { PreferenciasDeAviso } from '@/lib/quadro/avisos-compromissos'
import type { LembreteParaAvisar } from '@/lib/quadro/avisos-lembretes'
import type { Envio } from './avisos-compromissos'
import { enviarAvisosDeLembretes, type LembretesDaHoraRepo } from './avisos-lembretes'

const DIA = '2026-12-14'
const membros: MembroDaCasa[] = [
  { casaId: 'c1', userId: 'ana', papel: 'adulto' },
  { casaId: 'c1', userId: 'leo', papel: 'filho' },
]
const lembrete = (o: Partial<LembreteParaAvisar['lembrete']> = {}): LembreteParaAvisar => ({
  casaId: 'c1',
  lembrete: { id: 'l1', responsavelId: 'ana', titulo: 'Uniforme', dia: DIA, hora: '07:30', feitoEm: null, ...o },
})

function montar(lista: LembreteParaAvisar[], prefs: Record<string, Partial<PreferenciasDeAviso>> = {}) {
  const gravados = new Set<string>()
  const periodo = vi.fn(async () => lista)
  const repo: LembretesDaHoraRepo = { lembretesDoPeriodo: periodo, membros: async () => membros }
  const envios = {
    preferencias: async () => new Map(Object.entries(prefs).map(([u, p]) => [u, { contas: true, compromissos: true, casa: true, cartao: true, resumo: true, valores: true, ...p }])),
    reservar: async (e: Envio[]) => {
      const novos: Envio[] = []
      for (const x of e) {
        const k = `${x.userId}|${x.chave}`
        if (!gravados.has(k)) { gravados.add(k); novos.push(x) }
      }
      return novos
    },
  }
  return { repo, envios, gravados, periodo }
}

describe('enviarAvisosDeLembretes', () => {
  it('avisa o responsável na hora marcada e olha ontem e hoje', async () => {
    const { repo, envios, periodo } = montar([lembrete()])
    const avisar = vi.fn(async () => {})
    expect(await enviarAvisosDeLembretes(envios, repo, avisar, { dia: DIA, hora: '07:30' })).toBe(1)
    expect(avisar).toHaveBeenCalledWith(['ana'], expect.objectContaining({ corpo: 'Lembrete: Uniforme, 7h30' }))
    expect(periodo).toHaveBeenCalledWith('2026-12-13', DIA)
  })

  it('nunca repete: a rodada seguinte (5 minutos depois) não avisa de novo', async () => {
    const { repo, envios } = montar([lembrete()])
    const avisar = vi.fn(async () => {})
    await enviarAvisosDeLembretes(envios, repo, avisar, { dia: DIA, hora: '07:30' })
    expect(await enviarAvisosDeLembretes(envios, repo, avisar, { dia: DIA, hora: '07:35' })).toBe(0)
    expect(avisar).toHaveBeenCalledTimes(1)
  })

  it('quem desligou "Casa e família" não recebe e nem fica marcado como avisado', async () => {
    const { repo, envios, gravados } = montar([lembrete()], { ana: { casa: false } })
    const avisar = vi.fn(async () => {})
    expect(await enviarAvisosDeLembretes(envios, repo, avisar, { dia: DIA, hora: '07:30' })).toBe(0)
    expect(avisar).not.toHaveBeenCalled()
    expect(gravados.size).toBe(0)
  })

  it('desligar só o resumo ou só os compromissos não corta o lembrete na hora', async () => {
    const { repo, envios } = montar([lembrete()], { ana: { resumo: false, compromissos: false } })
    expect(await enviarAvisosDeLembretes(envios, repo, vi.fn(async () => {}), { dia: DIA, hora: '07:30' })).toBe(1)
  })

  it('sem nada na hora, nem lê as preferências nem grava envio', async () => {
    const { repo, envios } = montar([lembrete()])
    const pref = vi.spyOn(envios, 'preferencias')
    expect(await enviarAvisosDeLembretes(envios, repo, vi.fn(async () => {}), { dia: DIA, hora: '06:00' })).toBe(0)
    expect(pref).not.toHaveBeenCalled()
  })

  it('cada lembrete é um aviso, para a sua pessoa', async () => {
    const { repo, envios } = montar([lembrete(), lembrete({ id: 'l2', responsavelId: 'leo', titulo: 'Dever' })])
    const avisar = vi.fn(async () => {})
    expect(await enviarAvisosDeLembretes(envios, repo, avisar, { dia: DIA, hora: '07:30' })).toBe(2)
    expect(avisar).toHaveBeenCalledWith(['leo'], expect.objectContaining({ corpo: 'Lembrete: Dever, 7h30' }))
  })
})
