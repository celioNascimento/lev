import { describe, expect, it, vi } from 'vitest'
import { PRAZOS_DE_RETENCAO } from '@/lib/privacidade/retencao'
import { executarRetencao, type RetencaoRepo } from './retencao'

const zeros = { convites: 0, codigosTablet: 0, cofreLixeira: 0, tarefasConferidas: 0, pedidosDecididos: 0, textoPedidos: 0, provasExclusoes: 0, provasConsentimentos: 0, provasPedidos: 0 }

describe('executarRetencao', () => {
  it('passa os prazos do código e a escolha de apagar ao banco', async () => {
    const executar = vi.fn().mockResolvedValue({ apagou: false, contagens: zeros })
    const r = await executarRetencao({ executar } as RetencaoRepo, false)
    expect(executar).toHaveBeenCalledWith(PRAZOS_DE_RETENCAO, false)
    expect(r.apagou).toBe(false)
  })
  it('com prazo inválido, não chama o banco', async () => {
    const executar = vi.fn()
    await expect(executarRetencao({ executar } as RetencaoRepo, true, { ...PRAZOS_DE_RETENCAO, convitesDias: 0 })).rejects.toThrow('convitesDias')
    expect(executar).not.toHaveBeenCalled()
  })
})
