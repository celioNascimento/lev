import { describe, expect, it, vi } from 'vitest'
import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import type { Assinatura } from './push'
import { criarEnviador, lerConfigPush, VALIDADE_DO_AVISO_EM_SEGUNDOS } from './push-envio'

const config = { chavePublica: 'publica', chavePrivada: 'privada', contato: 'mailto:eu@exemplo.com' }
const celular: Assinatura = { id: '1', userId: 'celio', endpoint: 'https://push.exemplo/1', p256dh: 'p', auth: 'a' }
const aviso: Aviso = { titulo: 'Contas a pagar', corpo: 'Vence hoje: Luz', url: '/contas/pagar', tag: 'contas-a-pagar' }

describe('lerConfigPush', () => {
  it('lê as três variáveis', () => {
    expect(lerConfigPush({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: ' pub ', VAPID_PRIVATE_KEY: 'priv', VAPID_SUBJECT: 'mailto:a@b.com' })).toEqual({ chavePublica: 'pub', chavePrivada: 'priv', contato: 'mailto:a@b.com' })
  })

  it('diz o NOME das que faltam, sem valor nenhum', () => {
    expect(() => lerConfigPush({ VAPID_PRIVATE_KEY: 'priv' })).toThrow(/NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_SUBJECT/)
    expect(() => lerConfigPush({ VAPID_PRIVATE_KEY: 'priv-secreta' })).not.toThrow('priv-secreta')
  })

  it('o contato precisa ser mailto: ou https://', () => {
    expect(() => lerConfigPush({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'a', VAPID_PRIVATE_KEY: 'b', VAPID_SUBJECT: 'eu@exemplo.com' })).toThrow(/mailto:/)
  })
})

describe('criarEnviador', () => {
  it('envia o aviso como texto JSON, com as chaves VAPID e validade curta', async () => {
    const web = vi.fn(async () => ({}))
    expect(await criarEnviador(config, web)(celular, aviso)).toBe('ok')
    expect(web).toHaveBeenCalledWith(
      { endpoint: 'https://push.exemplo/1', keys: { p256dh: 'p', auth: 'a' } },
      JSON.stringify(aviso),
      { vapidDetails: { subject: 'mailto:eu@exemplo.com', publicKey: 'publica', privateKey: 'privada' }, TTL: VALIDADE_DO_AVISO_EM_SEGUNDOS, urgency: 'normal' },
    )
  })

  it.each([404, 410])('status %i quer dizer assinatura expirada', async (statusCode) => {
    const web = vi.fn(async () => { throw Object.assign(new Error('gone'), { statusCode }) })
    expect(await criarEnviador(config, web)(celular, aviso)).toBe('expirada')
  })

  it('outro erro é falha comum e o log não leva o endereço do celular', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const web = vi.fn(async () => { throw Object.assign(new Error('https://push.exemplo/1 caiu'), { statusCode: 500 }) })
    expect(await criarEnviador(config, web)(celular, aviso)).toBe('falhou')
    expect(JSON.stringify(log.mock.calls)).not.toContain('push.exemplo')
    log.mockRestore()
  })

  it('erro sem código (rede) também é falha comum', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await criarEnviador(config, async () => { throw new Error('rede') })(celular, aviso)).toBe('falhou')
    log.mockRestore()
  })
})
