import { createSign } from 'node:crypto'
import { classificarRespostaFcm, montarMensagem, type ResultadoDoFcm } from '@/lib/widget/push'

// Envio de verdade pelo FCM (HTTP v1). A credencial é a "conta de serviço" do Firebase: fica SÓ nas variáveis de ambiente da Vercel
// (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY). Nunca no código, nunca no chat, nunca no log.
// Sem elas, o push fica desligado (o widget segue atualizando sozinho a cada ~15 min).

export type ConfigFcm = { projectId: string; clientEmail: string; chavePrivada: string }

export function lerConfigFcm(env: Record<string, string | undefined> = process.env): ConfigFcm | null {
  const projectId = env.FIREBASE_PROJECT_ID?.trim()
  const clientEmail = env.FIREBASE_CLIENT_EMAIL?.trim()
  // Na Vercel a chave costuma ser colada com "\n" literal no lugar das quebras de linha.
  const chavePrivada = env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n').trim()
  const faltando = [!projectId && 'FIREBASE_PROJECT_ID', !clientEmail && 'FIREBASE_CLIENT_EMAIL', !chavePrivada && 'FIREBASE_PRIVATE_KEY'].filter(Boolean)
  if (faltando.length === 3) return null
  if (!projectId || !clientEmail || !chavePrivada) throw new Error(`Faltam variáveis do push do widget: ${faltando.join(', ')}. Veja .env.example.`)
  if (!/^[a-z0-9-]+$/i.test(projectId)) throw new Error('FIREBASE_PROJECT_ID inválido.')
  return { projectId, clientEmail, chavePrivada }
}

const ESCOPO = 'https://www.googleapis.com/auth/firebase.messaging'
const URL_TOKEN = 'https://oauth2.googleapis.com/token'

const b64url = (x: string | Buffer) => Buffer.from(x).toString('base64url')

// JWT (RS256) assinado com a chave da conta de serviço, trocado por um token de acesso de ~1 hora.
export function assinarJwt(config: ConfigFcm, agoraSeg: number): string {
  const cabecalho = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const corpo = b64url(JSON.stringify({ iss: config.clientEmail, scope: ESCOPO, aud: URL_TOKEN, iat: agoraSeg, exp: agoraSeg + 3600 }))
  const assinatura = createSign('RSA-SHA256').update(`${cabecalho}.${corpo}`).sign(config.chavePrivada)
  return `${cabecalho}.${corpo}.${b64url(assinatura)}`
}

type Busca = (url: string, init: { method: 'POST'; headers: Record<string, string>; body: string }) => Promise<{ status: number; json(): Promise<unknown> }>
export type EnviarFcm = (token: string) => Promise<ResultadoDoFcm>

export function criarEnviadorFcm(config: ConfigFcm, busca: Busca = (u, i) => fetch(u, i), agora: () => number = Date.now): EnviarFcm {
  let acesso: { valor: string; venceEm: number } | null = null

  const obterAcesso = async (): Promise<string | null> => {
    if (acesso && acesso.venceEm > agora() + 60_000) return acesso.valor
    const jwt = assinarJwt(config, Math.floor(agora() / 1000))
    const r = await busca(URL_TOKEN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }).toString(),
    })
    if (r.status !== 200) return null
    const j = (await r.json().catch(() => null)) as { access_token?: unknown; expires_in?: unknown } | null
    if (!j || typeof j.access_token !== 'string') return null
    acesso = { valor: j.access_token, venceEm: agora() + (typeof j.expires_in === 'number' ? j.expires_in : 3600) * 1000 }
    return acesso.valor
  }

  return async (token) => {
    try {
      const bearer = await obterAcesso()
      if (!bearer) {
        console.error('Falha ao entrar no FCM: sem token de acesso')
        return 'falhou'
      }
      const r = await busca(`https://fcm.googleapis.com/v1/projects/${config.projectId}/messages:send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bearer}` },
        body: JSON.stringify(montarMensagem(token)),
      })
      const resultado = classificarRespostaFcm(r.status, await r.json().catch(() => null))
      // Token de acesso recusado: descarta para pedir outro na próxima.
      if (r.status === 401) acesso = null
      // Só o código vai para o log: o token do aparelho é semi-secreto.
      if (resultado === 'falhou') console.error('Falha ao enviar push do widget:', r.status)
      return resultado
    } catch (e) {
      console.error('Falha ao enviar push do widget:', e instanceof Error ? e.name : 'erro')
      return 'falhou'
    }
  }
}
