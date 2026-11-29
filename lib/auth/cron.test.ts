import { describe, expect, it } from 'vitest'
import { recusarSeNaoForCron } from './cron'

const pedido = (auth?: string) => new Request('http://localhost/x', { headers: auth ? { authorization: auth } : {} })

describe('recusarSeNaoForCron', () => {
  it('sem segredo configurado, recusa tudo com 500', async () => {
    expect(recusarSeNaoForCron(pedido('Bearer qualquer'), '')?.status).toBe(500)
    expect(recusarSeNaoForCron(pedido('Bearer qualquer'), undefined)?.status).toBe(500)
  })
  it('sem cabeçalho ou com segredo errado, 401', () => {
    expect(recusarSeNaoForCron(pedido(), 'certo')?.status).toBe(401)
    expect(recusarSeNaoForCron(pedido('Bearer errado'), 'certo')?.status).toBe(401)
    expect(recusarSeNaoForCron(pedido('certo'), 'certo')?.status).toBe(401)
  })
  it('com o segredo certo, deixa seguir (null)', () => {
    expect(recusarSeNaoForCron(pedido('Bearer certo'), 'certo')).toBeNull()
  })
})
