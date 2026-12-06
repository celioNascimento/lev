import { generateKeyPairSync, createVerify } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { assinarJwt, criarEnviadorFcm, lerConfigFcm, type ConfigFcm } from './fcm-envio'

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const CHAVE = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
const CONFIG: ConfigFcm = { projectId: 'meu-projeto', clientEmail: 'conta@meu-projeto.iam.gserviceaccount.com', chavePrivada: CHAVE }

describe('lerConfigFcm', () => {
  it('sem nenhuma variável: push desligado (null), sem erro', () => {
    expect(lerConfigFcm({})).toBeNull()
  })
  it('lê as três e troca \\n literal por quebra de linha', () => {
    const c = lerConfigFcm({ FIREBASE_PROJECT_ID: 'p-1', FIREBASE_CLIENT_EMAIL: 'a@b.c', FIREBASE_PRIVATE_KEY: 'linha1\\nlinha2' })
    expect(c).toEqual({ projectId: 'p-1', clientEmail: 'a@b.c', chavePrivada: 'linha1\nlinha2' })
  })
  it('só algumas: erro dizendo quais faltam, sem mostrar valor nenhum', () => {
    expect(() => lerConfigFcm({ FIREBASE_PROJECT_ID: 'p-1', FIREBASE_PRIVATE_KEY: 'segredo-123' })).toThrow(/FIREBASE_CLIENT_EMAIL/)
    try {
      lerConfigFcm({ FIREBASE_PROJECT_ID: 'p-1', FIREBASE_PRIVATE_KEY: 'segredo-123' })
    } catch (e) {
      expect((e as Error).message).not.toContain('segredo-123')
    }
  })
  it('project id com caracteres estranhos é recusado (vai na URL)', () => {
    expect(() => lerConfigFcm({ FIREBASE_PROJECT_ID: 'a/../b', FIREBASE_CLIENT_EMAIL: 'a@b.c', FIREBASE_PRIVATE_KEY: 'k' })).toThrow(/inválido/)
  })
})

describe('assinarJwt', () => {
  it('gera um JWT RS256 que a chave pública confere, com escopo e validade de 1 hora', () => {
    const jwt = assinarJwt(CONFIG, 1_700_000_000)
    const [c, p, s] = jwt.split('.')
    expect(JSON.parse(Buffer.from(c, 'base64url').toString())).toEqual({ alg: 'RS256', typ: 'JWT' })
    expect(JSON.parse(Buffer.from(p, 'base64url').toString())).toEqual({
      iss: CONFIG.clientEmail,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: 1_700_000_000,
      exp: 1_700_003_600,
    })
    expect(createVerify('RSA-SHA256').update(`${c}.${p}`).verify(publicKey, Buffer.from(s, 'base64url'))).toBe(true)
  })
})

type Resp = { status: number; json(): Promise<unknown> }
const resp = (status: number, corpo: unknown = {}): Resp => ({ status, json: async () => corpo })

describe('criarEnviadorFcm', () => {
  const busca = vi.fn()
  let agora = 1_700_000_000_000
  beforeEach(() => {
    busca.mockReset()
    agora = 1_700_000_000_000
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  const novo = () => criarEnviadorFcm(CONFIG, busca, () => agora)

  it('pega o token de acesso, envia a mensagem só de dados e responde ok', async () => {
    busca.mockResolvedValueOnce(resp(200, { access_token: 'acesso-1', expires_in: 3600 })).mockResolvedValueOnce(resp(200, { name: 'x' }))
    expect(await novo()('tok-do-aparelho-123456')).toBe('ok')
    expect(busca.mock.calls[0][0]).toBe('https://oauth2.googleapis.com/token')
    const [url, init] = busca.mock.calls[1]
    expect(url).toBe('https://fcm.googleapis.com/v1/projects/meu-projeto/messages:send')
    expect(init.headers.Authorization).toBe('Bearer acesso-1')
    expect(JSON.parse(init.body).message.data).toEqual({ tipo: 'atualizar-widget' })
  })

  it('reaproveita o token de acesso até perto de vencer e depois pede outro', async () => {
    busca.mockResolvedValue(resp(200, { access_token: 'a', expires_in: 3600 }))
    const enviar = novo()
    await enviar('tok-do-aparelho-123456')
    await enviar('tok-do-aparelho-123456')
    expect(busca.mock.calls.filter((c) => c[0].includes('oauth2')).length).toBe(1)
    agora += 3_560_000
    await enviar('tok-do-aparelho-123456')
    expect(busca.mock.calls.filter((c) => c[0].includes('oauth2')).length).toBe(2)
  })

  it('token do aparelho morto: expirada', async () => {
    busca.mockResolvedValueOnce(resp(200, { access_token: 'a' })).mockResolvedValueOnce(resp(404, { error: { details: [{ errorCode: 'UNREGISTERED' }] } }))
    expect(await novo()('tok-do-aparelho-123456')).toBe('expirada')
  })

  it('não conseguir entrar no FCM, 5xx ou rede caindo: falhou, sem lançar nem logar o token', async () => {
    busca.mockResolvedValueOnce(resp(401))
    expect(await novo()('tok-do-aparelho-123456')).toBe('falhou')
    busca.mockReset().mockRejectedValue(new Error('rede com tok-do-aparelho-123456'))
    expect(await novo()('tok-do-aparelho-123456')).toBe('falhou')
    expect(JSON.stringify((console.error as unknown as { mock: { calls: unknown[] } }).mock.calls)).not.toContain('tok-do-aparelho')
  })

  it('401 no envio descarta o acesso guardado', async () => {
    busca.mockResolvedValue(resp(200, { access_token: 'a', expires_in: 3600 }))
    const enviar = novo()
    await enviar('tok-do-aparelho-123456')
    busca.mockResolvedValueOnce(resp(401)).mockResolvedValue(resp(200, { access_token: 'b', expires_in: 3600 }))
    expect(await enviar('tok-do-aparelho-123456')).toBe('falhou')
    await enviar('tok-do-aparelho-123456')
    expect(busca.mock.calls.filter((c) => c[0].includes('oauth2')).length).toBe(2)
  })
})
