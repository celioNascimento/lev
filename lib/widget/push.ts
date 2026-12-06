// Push silencioso do widget (FCM), regras puras. O push NÃO leva dado nenhum: só manda o widget reler o servidor.
// Assim nada de dinheiro ou da casa passa pelo Google, e o que a pessoa vê continua vindo do /api/widget com o login dela.

export const MIN_TOKEN = 20
export const MAX_TOKEN = 4096

export const ERRO_PUSH_TOKEN = 'Não foi possível guardar o aviso deste aparelho.'

// Token do FCM: texto sem espaço nem controle, só caracteres que o FCM usa (letras, números, - _ : . / = +).
export function validarTokenFcm(valor: unknown): { ok: true; token: string } | { ok: false } {
  if (typeof valor !== 'string') return { ok: false }
  const token = valor.trim()
  if (token.length < MIN_TOKEN || token.length > MAX_TOKEN) return { ok: false }
  if (!/^[A-Za-z0-9_\-:.\/=+]+$/.test(token)) return { ok: false }
  return { ok: true, token }
}

// Um pedido de "reler" que chega horas depois não serve: o widget já relê sozinho a cada ~15 min.
export const VALIDADE_DO_PUSH_EM_SEGUNDOS = 60 * 60

export type MensagemFcm = {
  message: {
    token: string
    data: { tipo: 'atualizar-widget' }
    android: { priority: 'HIGH'; ttl: string; collapse_key: string }
  }
}

// Só dados (sem "notification"): o app acorda, o widget relê e ninguém vê aviso. collapse_key junta pedidos repetidos.
export function montarMensagem(token: string): MensagemFcm {
  return {
    message: {
      token,
      data: { tipo: 'atualizar-widget' },
      android: { priority: 'HIGH', ttl: `${VALIDADE_DO_PUSH_EM_SEGUNDOS}s`, collapse_key: 'atualizar-widget' },
    },
  }
}

export type ResultadoDoFcm = 'ok' | 'expirada' | 'falhou'

// O FCM responde 404 (UNREGISTERED) quando o app foi desinstalado ou o token trocou; 400 INVALID_ARGUMENT quando o token é inválido.
// Os dois não voltam a funcionar: o token some do banco. O resto (429, 5xx, rede) é falha passageira.
export function classificarRespostaFcm(status: number, corpo: unknown): ResultadoDoFcm {
  if (status >= 200 && status < 300) return 'ok'
  const detalhes = (corpo as { error?: { status?: unknown; details?: { errorCode?: unknown }[] } } | null)?.error
  const codigo = detalhes?.details?.find((d) => typeof d?.errorCode === 'string')?.errorCode
  if (status === 404 || codigo === 'UNREGISTERED') return 'expirada'
  if (status === 400 && (detalhes?.status === 'INVALID_ARGUMENT' || codigo === 'INVALID_ARGUMENT')) return 'expirada'
  return 'falhou'
}
