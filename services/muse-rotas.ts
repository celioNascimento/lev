import { podeProporAgenda, type EscopoDaChave } from '@/lib/muse/agenda-pedidos'
import { SEGUNDOS_PARA_TENTAR_DE_NOVO, excedeuLimite } from '@/lib/muse/limite'
import { autenticarChave, type ChavesRepo } from './chaves-muse'
import type { ResultadoDoPedido } from './muse-pedidos'

// O molde de toda rota do Muse: confere a chave, conta o pedido, (se a rota escreve) confere o escopo e lê o corpo, e responde. Nada de cookies; a rota se protege sozinha.
// Qualquer falha responde só um código curto, sem dado, sem a chave e sem o motivo detalhado.

const SEM_CACHE = { 'Cache-Control': 'no-store' }
const STATUS = { 'sem-chave': 401, 'chave-invalida': 403, 'falha-interna': 500 } as const
// Corpo de pedido de escrita: título, dia, horas e local cabem folgado em 4 KB; mais que isso é recusado sem ler.
export const MAX_CORPO_BYTES = 4096

export type Contexto = { userId: string; casaId: string; chaveId: string; escopo: EscopoDaChave }
export type DependenciasDoMuse = { repo: ChavesRepo; agora: () => Date }
// `exigeAgenda`: só chave com escopo "agenda" passa (rotas de pedido). `comCorpo`: lê e valida o JSON do corpo antes de chamar a leitura.
export type OpcoesDaRota = { exigeAgenda?: boolean; comCorpo?: boolean }

export const jsonDoMuse = (corpo: unknown, status = 200, extra: Record<string, string> = {}) => Response.json(corpo, { status, headers: { ...SEM_CACHE, ...extra } })

// Lê o corpo como JSON: vazio, grande demais ou inválido = nulo (a rota responde 400).
async function lerCorpoJson(request: Request): Promise<{ ok: true; valor: unknown } | { ok: false }> {
  const texto = await request.text()
  if (!texto || new TextEncoder().encode(texto).length > MAX_CORPO_BYTES) return { ok: false }
  try {
    return { ok: true, valor: JSON.parse(texto) as unknown }
  } catch {
    return { ok: false }
  }
}

export async function responderMuse(
  request: Request,
  dep: DependenciasDoMuse,
  ler: (ctx: Contexto, params: URLSearchParams, hoje: Date, corpo: unknown) => Promise<Response | Record<string, unknown> | Record<string, unknown>[]>,
  opcoes: OpcoesDaRota = {},
): Promise<Response> {
  const agora = dep.agora()
  const auth = await autenticarChave(dep.repo, request.headers.get('authorization'), agora)
  if (!auth.ok) return jsonDoMuse({ erro: auth.erro }, STATUS[auth.erro])
  try {
    if (excedeuLimite(await dep.repo.contarPedido(auth.chaveId))) return jsonDoMuse({ erro: 'muitos-pedidos' }, 429, { 'Retry-After': String(SEGUNDOS_PARA_TENTAR_DE_NOVO) })
    // Chave válida, mas só de leitura: não passa nas rotas de pedido.
    if (opcoes.exigeAgenda && !podeProporAgenda(auth.escopo)) return jsonDoMuse({ erro: 'chave-sem-escopo' }, 403)
    let corpo: unknown = null
    if (opcoes.comCorpo) {
      const c = await lerCorpoJson(request)
      if (!c.ok) return pedidoInvalido()
      corpo = c.valor
    }
    const lido = await ler({ userId: auth.userId, casaId: auth.casaId, chaveId: auth.chaveId, escopo: auth.escopo }, new URL(request.url).searchParams, agora, corpo)
    return lido instanceof Response ? lido : jsonDoMuse(lido)
  } catch (e) {
    // Só o texto vai para o log, nunca a chave, o cabeçalho nem o corpo.
    console.error('Falha no Muse:', e instanceof Error ? e.message : 'erro desconhecido')
    return jsonDoMuse({ erro: 'falha-interna' }, 500)
  }
}

export const pedidoInvalido = (): Response => jsonDoMuse({ erro: 'pedido-invalido' }, 400)

// Resposta das rotas de pedido: 201 quando criou, 200 quando devolve um pedido que já existia; erros com código curto e um detalhe fixo (sem dado de ninguém).
export function responderPedido(r: ResultadoDoPedido): Response {
  if (r.ok) return jsonDoMuse(r.pedido, r.criado ? 201 : 200)
  return jsonDoMuse(r.detalhe ? { erro: r.erro, detalhe: r.detalhe } : { erro: r.erro }, r.status)
}
