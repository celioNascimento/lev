import webpush from 'web-push'
import type { Aviso } from '@/lib/financas/contas-a-pagar-push'
import type { Assinatura, Enviar } from './push'

// Envio de verdade pelo serviço de push do navegador (Web Push + VAPID). As chaves ficam só no servidor
// (Vercel > Settings > Environment Variables). Nunca no código, nunca no chat.

export type ConfigPush = { chavePublica: string; chavePrivada: string; contato: string }

export function lerConfigPush(env: Record<string, string | undefined> = process.env): ConfigPush {
  const chavePublica = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim()
  const chavePrivada = env.VAPID_PRIVATE_KEY?.trim()
  const contato = env.VAPID_SUBJECT?.trim()
  const faltando = [!chavePublica && 'NEXT_PUBLIC_VAPID_PUBLIC_KEY', !chavePrivada && 'VAPID_PRIVATE_KEY', !contato && 'VAPID_SUBJECT'].filter(Boolean)
  if (!chavePublica || !chavePrivada || !contato) throw new Error(`Faltam variáveis do aviso no celular: ${faltando.join(', ')}. Veja .env.example.`)
  if (!contato.startsWith('mailto:') && !contato.startsWith('https://')) throw new Error('VAPID_SUBJECT deve começar com mailto: ou https://.')
  return { chavePublica, chavePrivada, contato }
}

type EnviarWeb = (
  assinatura: { endpoint: string; keys: { p256dh: string; auth: string } },
  corpo: string,
  opcoes: { vapidDetails: { subject: string; publicKey: string; privateKey: string }; TTL: number; urgency: 'normal' },
) => Promise<unknown>

// Um lembrete de conta que chega 6 horas depois já não serve: o serviço de push descarta se o celular estiver desligado.
export const VALIDADE_DO_AVISO_EM_SEGUNDOS = 6 * 60 * 60

export function criarEnviador(config: ConfigPush, enviarWeb: EnviarWeb = (s, c, o) => webpush.sendNotification(s, c, o)): Enviar {
  return async (a: Assinatura, aviso: Aviso) => {
    try {
      await enviarWeb(
        { endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } },
        JSON.stringify(aviso),
        { vapidDetails: { subject: config.contato, publicKey: config.chavePublica, privateKey: config.chavePrivada }, TTL: VALIDADE_DO_AVISO_EM_SEGUNDOS, urgency: 'normal' },
      )
      return 'ok'
    } catch (e) {
      const status = typeof e === 'object' && e !== null && 'statusCode' in e ? Number((e as { statusCode: unknown }).statusCode) : null
      // 404 e 410: o celular desinstalou o app ou tirou a permissão. A assinatura não volta a funcionar.
      if (status === 404 || status === 410) return 'expirada'
      // Só o código vai para o log: o endereço do celular é semi-secreto.
      console.error('Falha ao enviar aviso:', status ?? 'sem código')
      return 'falhou'
    }
  }
}
