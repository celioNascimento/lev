import { describe, expect, it, vi } from 'vitest'
import { ERRO_COMPRA_OCULTA, recusarSeOculta } from './ocultas'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'

describe('recusarSeOculta', () => {
  it('recusa quando alguma das compras está oculta', async () => {
    const guarda = { ocultasEntre: vi.fn(async () => [B]) }
    expect(await recusarSeOculta(guarda, [A, B])).toEqual({ ok: false, erro: ERRO_COMPRA_OCULTA })
    expect(ERRO_COMPRA_OCULTA).toBe('Compra oculta: mostre-a antes.')
  })
  it('deixa passar quando nenhuma está oculta', async () => {
    expect(await recusarSeOculta({ ocultasEntre: async () => [] }, A)).toBeNull()
  })
  it('aceita um id só e ignora o que não é id', async () => {
    const guarda = { ocultasEntre: vi.fn(async () => []) }
    await recusarSeOculta(guarda, [A, A, 'lixo', 5])
    expect(guarda.ocultasEntre).toHaveBeenCalledWith([A])
    expect(await recusarSeOculta(guarda, 'lixo')).toBeNull()
  })
  it('se não der para conferir, recusa (lado seguro)', async () => {
    const r = await recusarSeOculta({ ocultasEntre: async () => { throw new Error('rede') } }, A)
    expect(r).toMatchObject({ ok: false })
  })
})
