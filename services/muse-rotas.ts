import { SEGUNDOS_PARA_TENTAR_DE_NOVO, excedeuLimite } from '@/lib/muse/limite'
import { autenticarChave, type ChavesRepo } from './chaves-muse'

// O molde de toda rota do Muse: confere a chave, conta o pedido, lê, responde. Nada de cookies; a rota se protege sozinha.
// Qualquer falha responde só um código curto, sem dado, sem a chave e sem o motivo detalhado.

const SEM_CACHE = { 'Cache-Control': 'no-store' }
const STATUS = { 'sem-chave': 401, 'chave-invalida': 403, 'falha-interna': 500 } as const

export type Contexto = { userId: string; casaId: string }
export type DependenciasDoMuse = { repo: ChavesRepo; agora: () => Date }

const json = (corpo: unknown, status = 200, extra: Record<string, string> = {}) => Response.json(corpo, { status, headers: { ...SEM_CACHE, ...extra } })

export async function responderMuse(
  request: Request,
  dep: DependenciasDoMuse,
  ler: (ctx: Contexto, params: URLSearchParams, hoje: Date) => Promise<Response | Record<string, unknown> | Record<string, unknown>[]>,
): Promise<Response> {
  const agora = dep.agora()
  const auth = await autenticarChave(dep.repo, request.headers.get('authorization'), agora)
  if (!auth.ok) return json({ erro: auth.erro }, STATUS[auth.erro])
  try {
    if (excedeuLimite(await dep.repo.contarPedido(auth.chaveId))) return json({ erro: 'muitos-pedidos' }, 429, { 'Retry-After': String(SEGUNDOS_PARA_TENTAR_DE_NOVO) })
    const lido = await ler({ userId: auth.userId, casaId: auth.casaId }, new URL(request.url).searchParams, agora)
    return lido instanceof Response ? lido : json(lido)
  } catch (e) {
    // Só o texto vai para o log, nunca a chave, o cabeçalho nem o corpo.
    console.error('Falha no Muse:', e instanceof Error ? e.message : 'erro desconhecido')
    return json({ erro: 'falha-interna' }, 500)
  }
}

export const pedidoInvalido = (): Response => json({ erro: 'pedido-invalido' }, 400)
