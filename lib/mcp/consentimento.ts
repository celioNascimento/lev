// Conector do Claude, PR 2: regras puras da tela de consentimento OAuth (docs/passagem-mcp.md).
// O Supabase (servidor OAuth 2.1) manda a pessoa para `<Site URL>/oauth/consentimento?authorization_id=...`. Aqui ficam:
// o caminho, a leitura do id, como o id sobrevive ao login (senha e código), o que a tela mostra sobre quem pede,
// o aviso de endereço estranho e a conferência do endereço de volta. Na dúvida, recusa.

import { INVISIVEIS } from '@/lib/muse/chave'

export const CAMINHO_DO_CONSENTIMENTO = '/oauth/consentimento'
export const ROTA_APLICATIVOS_CONECTADOS = '/seguranca/conexoes'
// Nome do parâmetro que o Supabase usa, e o nome curto que levamos pelas telas de entrada.
export const PARAMETRO_DO_SUPABASE = 'authorization_id'
export const PARAMETRO_NO_LOGIN = 'autorizacao'
// Telas de entrada que levam o id adiante: a senha e o código.
const TELAS_DE_ENTRADA = ['/entrar', '/verificar']

export const LIMITE_DE_CONEXOES_ATIVAS = 5
export const MAX_NOME_DO_CLIENTE = 80
export const DIAS_DA_CONEXAO_DESLIGADA = 30

// O id é opaco; aceitamos só letras, números e - _ . ~ (o que cabe numa URL sem codificar), de 8 a 200 letras.
const ID = /^[A-Za-z0-9._~-]{8,200}$/
export const idDaAutorizacao = (v: unknown): string | null => (typeof v === 'string' && ID.test(v) ? v : null)

export const caminhoDoConsentimento = (id: string): string => `${CAMINHO_DO_CONSENTIMENTO}?${PARAMETRO_DO_SUPABASE}=${encodeURIComponent(id)}`

// Quando a barreira de login manda quem abriu o consentimento para /entrar ou /verificar, o id vai junto (só ele, nunca outro destino).
// Devolve o texto da busca (sem "?") ou nulo quando não há o que levar.
export function buscaParaOLogin(caminhoPedido: string, busca: URLSearchParams, destino: string): string | null {
  if (caminhoPedido.replace(/\/$/, '') !== CAMINHO_DO_CONSENTIMENTO || !TELAS_DE_ENTRADA.includes(destino)) return null
  const id = idDaAutorizacao(busca.get(PARAMETRO_DO_SUPABASE)) ?? idDaAutorizacao(busca.get(PARAMETRO_NO_LOGIN))
  return id ? `${PARAMETRO_NO_LOGIN}=${encodeURIComponent(id)}` : null
}

// Depois da senha e do código: volta ao consentimento se havia um id válido; senão, a tela inicial de sempre.
// O destino é montado aqui, nunca copiado da URL (não abre redirecionamento para fora).
export function destinoAposLogin(busca: string): string {
  const id = idDaAutorizacao(new URLSearchParams(busca).get(PARAMETRO_NO_LOGIN))
  return id ? caminhoDoConsentimento(id) : '/'
}

// O endereço de volta do cliente: só https, ou http no próprio aparelho (o Claude Code usa localhost).
export type Retorno = { host: string; local: boolean }
const LOCAIS = ['localhost', '127.0.0.1', '[::1]']

export function retornoDoCliente(uri: unknown): Retorno | null {
  if (typeof uri !== 'string') return null
  let u: URL
  try {
    u = new URL(uri)
  } catch {
    return null
  }
  if (u.username || u.password) return null
  const local = LOCAIS.includes(u.hostname)
  if (u.protocol === 'https:') return { host: u.host, local }
  if (u.protocol === 'http:' && local) return { host: u.host, local: true }
  return null
}

// O endereço final (com o código) tem de ser o mesmo endereço de volta registrado, só com a busca acrescentada.
export function retornoConfere(urlFinal: unknown, uriRegistrada: unknown): boolean {
  if (typeof urlFinal !== 'string' || typeof uriRegistrada !== 'string' || !retornoDoCliente(urlFinal) || !retornoDoCliente(uriRegistrada)) return false
  const a = new URL(urlFinal)
  const b = new URL(uriRegistrada)
  return a.origin === b.origin && a.pathname === b.pathname
}

// Nome que o cliente deu a si mesmo ao se registrar: texto livre de fora. Sem letras invisíveis, sem espaço sobrando, cortado.
export function nomeDoCliente(nome: unknown): string {
  const limpo = typeof nome === 'string' ? nome.replace(INVISIVEIS, ' ').trim().replace(/\s+/g, ' ') : ''
  return (limpo || 'Aplicativo sem nome').slice(0, MAX_NOME_DO_CLIENTE)
}

// Endereços do Claude (Anthropic). Um pedido que se diz Claude e volta para outro lugar ganha aviso.
const HOSTS_DO_CLAUDE = ['claude.ai', 'claude.com']
const ehDoClaude = (host: string) => HOSTS_DO_CLAUDE.some((h) => host === h || host.endsWith(`.${h}`))

export function avisoDoCliente(nome: string, retorno: Retorno): string | null {
  if (retorno.local) return `Este pedido volta para um programa neste aparelho (${retorno.host}). Só continue se foi você que pediu agora.`
  if (/claude|anthropic/i.test(nome) && !ehDoClaude(retorno.host)) return `Este pedido diz ser do Claude, mas volta para ${retorno.host}. Só continue se reconhecer esse endereço.`
  return null
}
