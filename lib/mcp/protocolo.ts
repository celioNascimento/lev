// Conector do Claude, PR 3: o protocolo MCP (JSON-RPC 2.0 sobre HTTP, sem sessão e sem streaming). Só regras puras.
// O servidor do Levia responde cada POST com um JSON; não guarda estado entre chamadas (cada uma traz o token).
// Entende só o que precisa: initialize, notifications/*, ping, tools/list e tools/call. O resto responde "método desconhecido".

import { dicasDaFerramenta, type EsquemaDeEntrada, type Ferramenta } from './ferramentas'

export const VERSOES_DO_PROTOCOLO = ['2025-11-25', '2025-06-18', '2025-03-26'] as const
export const VERSAO_PADRAO = VERSOES_DO_PROTOCOLO[0]
export const MAX_CORPO_BYTES = 16 * 1024

export const NOME_DO_SERVIDOR = 'levia'
export const TITULO_DO_SERVIDOR = 'Levia'
export const INSTRUCOES =
  'Levia é a gestão da casa da família: contas, orçamento, agenda, veículos e o Quadro (compras, tarefas e lembretes). ' +
  'Responda em português, em linguagem simples. Valores em reais. Gasto, conta a pagar, compromisso e veículo só entram como pedido: ' +
  'diga à pessoa que ela confirma no Levia. Compras, tarefas e lembretes entram na hora.'

// Códigos do JSON-RPC.
export const ERRO_FORMATO = -32700
export const ERRO_PEDIDO = -32600
export const ERRO_METODO = -32601
export const ERRO_PARAMETROS = -32602
export const ERRO_INTERNO = -32603

export type Id = string | number
export type Chamada = { id: Id | null; metodo: string; params: Record<string, unknown> }
export type Resposta = { jsonrpc: '2.0'; id: Id | null; result?: unknown; error?: { code: number; message: string } }

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

// Lê UMA mensagem JSON-RPC. Lote (lista) não é aceito: o MCP atual não usa. `id` ausente = notificação (sem resposta).
export function lerChamada(texto: string): { ok: true; chamada: Chamada } | { ok: false; resposta: Resposta } {
  let bruto: unknown
  try {
    bruto = JSON.parse(texto)
  } catch {
    return { ok: false, resposta: erro(null, ERRO_FORMATO, 'JSON inválido.') }
  }
  if (!ehObjeto(bruto) || bruto.jsonrpc !== '2.0' || typeof bruto.method !== 'string') return { ok: false, resposta: erro(null, ERRO_PEDIDO, 'Pedido JSON-RPC inválido.') }
  const id = bruto.id
  if (id !== undefined && id !== null && typeof id !== 'string' && !(typeof id === 'number' && Number.isFinite(id))) return { ok: false, resposta: erro(null, ERRO_PEDIDO, 'Id inválido.') }
  if (bruto.params !== undefined && !ehObjeto(bruto.params)) return { ok: false, resposta: erro((id as Id) ?? null, ERRO_PARAMETROS, 'Parâmetros inválidos.') }
  return { ok: true, chamada: { id: id === undefined ? null : (id as Id | null), metodo: bruto.method, params: (bruto.params as Record<string, unknown>) ?? {} } }
}

export const ehNotificacao = (c: Chamada): boolean => c.id === null && c.metodo.startsWith('notifications/')

export const resultado = (id: Id | null, result: unknown): Resposta => ({ jsonrpc: '2.0', id, result })
export const erro = (id: Id | null, code: number, message: string): Resposta => ({ jsonrpc: '2.0', id, error: { code, message } })

// O cliente diz a versão que quer; se o Levia a conhece, usa a mesma; senão, a mais nova que conhece.
export const versaoCombinada = (pedida: unknown): string => (typeof pedida === 'string' && (VERSOES_DO_PROTOCOLO as readonly string[]).includes(pedida) ? pedida : VERSAO_PADRAO)

export function respostaDoInitialize(params: Record<string, unknown>, versaoDoApp: string): Record<string, unknown> {
  return {
    protocolVersion: versaoCombinada(params.protocolVersion),
    capabilities: { tools: { listChanged: false } },
    serverInfo: { name: NOME_DO_SERVIDOR, title: TITULO_DO_SERVIDOR, version: versaoDoApp },
    instructions: INSTRUCOES,
  }
}

export const ferramentaParaMcp = (f: Ferramenta) => ({ name: f.nome, title: f.titulo, description: f.descricao, inputSchema: f.entrada, annotations: { title: f.titulo, ...dicasDaFerramenta(f) } })

// Confere a entrada contra o esquema do catálogo (o subconjunto que ele usa): objeto, só campos conhecidos, obrigatórios presentes,
// tipos certos e valores da lista. Devolve o texto do problema, ou nulo quando está tudo certo.
export function conferirEntrada(esquema: EsquemaDeEntrada, entrada: unknown): string | null {
  const dados = entrada === undefined ? {} : entrada
  if (!ehObjeto(dados)) return 'A entrada deve ser um objeto.'
  for (const k of Object.keys(dados)) if (!(k in esquema.properties)) return `Campo não aceito: ${k}.`
  for (const r of esquema.required) if (dados[r] === undefined || dados[r] === null) return `Falta o campo ${r}.`
  for (const [k, p] of Object.entries(esquema.properties)) {
    const v = dados[k]
    if (v === undefined || v === null) continue
    const certo =
      p.type === 'string' ? typeof v === 'string' :
      p.type === 'boolean' ? typeof v === 'boolean' :
      p.type === 'number' ? typeof v === 'number' && Number.isFinite(v) :
      p.type === 'integer' ? Number.isInteger(v) :
      Array.isArray(v) && v.every((i) => typeof i === 'string')
    if (!certo) return `O campo ${k} tem o tipo errado.`
    if (p.enum && !p.enum.includes(v as string)) return `O campo ${k} só aceita: ${p.enum.join(', ')}.`
  }
  return null
}

// Resultado de uma ferramenta: o JSON como texto (o que todo cliente lê). Erro de uso volta como resultado com isError,
// para o Claude ler o motivo e corrigir, em vez de erro do protocolo.
export const resultadoDaFerramenta = (dados: unknown) => ({ content: [{ type: 'text', text: JSON.stringify(dados) }] })
export const erroDaFerramenta = (texto: string) => ({ content: [{ type: 'text', text: texto }], isError: true })
