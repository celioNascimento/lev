import { describe, expect, it, vi } from 'vitest'
import type { CasaParaAvisar } from '@/lib/familia/aviso-aniversarios'
import { enviarAvisosDeAniversarios } from './aniversarios-avisos'

const casa: CasaParaAvisar = {
  casaId: 'c1',
  casamento: null,
  pessoas: [
    { userId: 'pai', nome: 'Célio', papel: 'adulto', data: null },
    { userId: 'mae', nome: 'Gih', papel: 'adulto', data: { dia: 5, mes: 12, ano: null } },
  ],
}

describe('enviarAvisosDeAniversarios', () => {
  it('manda um aviso por aniversário e devolve só contagens', async () => {
    const avisar = vi.fn(async () => {})
    const r = await enviarAvisosDeAniversarios({ casas: async () => [casa] }, avisar, '2026-12-05')
    expect(r).toEqual({ casas: 1, avisos: 1 })
    expect(avisar).toHaveBeenCalledWith(['pai'], expect.objectContaining({ corpo: 'Hoje é aniversário de Gih.' }))
  })

  it('sem aniversário na janela, não manda nada', async () => {
    const avisar = vi.fn(async () => {})
    expect(await enviarAvisosDeAniversarios({ casas: async () => [casa] }, avisar, '2026-01-10')).toEqual({ casas: 1, avisos: 0 })
    expect(avisar).not.toHaveBeenCalled()
  })
})
