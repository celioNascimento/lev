import { describe, expect, it, vi } from 'vitest'
import { ERRO_INTERNO, ERRO_METODO, ERRO_PARAMETROS } from '@/lib/mcp/protocolo'
import type { ContextoDoMcp } from './mcp-acesso'
import { ErroDeUso } from './mcp-leituras'
import { TEXTO_SO_LEITURA, responderMcp } from './mcp-servidor'

vi.mock('./mcp-leituras', () => ({ ErroDeUso: class ErroDeUso extends Error {} }))

const ctx = (permissao: ContextoDoMcp['permissao'] = 'leitura'): ContextoDoMcp => ({ userId: 'u', casaId: 'c', conexaoId: 'x', permissao })
const prontas = new Set(['ver_agenda', 'ver_resumo_do_mes', 'adicionar_item_de_compra'])
const dep = (executar = vi.fn(async () => [{ titulo: 'Dentista' }])) => ({ prontas, executar, versaoDoApp: '0.1.0' })
const msg = (method: string, params?: unknown, id: number | null = 1) => JSON.stringify(id === null ? { jsonrpc: '2.0', method, params } : { jsonrpc: '2.0', id, method, params })

describe('responder MCP', () => {
  it('initialize e ping', async () => {
    expect(await responderMcp(msg('initialize', { protocolVersion: '2025-06-18' }), ctx(), dep())).toMatchObject({ id: 1, result: { protocolVersion: '2025-06-18', serverInfo: { name: 'levia' } } })
    expect(await responderMcp(msg('ping'), ctx(), dep())).toEqual({ jsonrpc: '2.0', id: 1, result: {} })
  })
  it('notificação não tem resposta', async () => {
    expect(await responderMcp(msg('notifications/initialized', undefined, null), ctx(), dep())).toBeNull()
  })
  it('lista só as prontas que a conexão pode usar', async () => {
    const leitura = (await responderMcp(msg('tools/list'), ctx('leitura'), dep())) as { result: { tools: { name: string }[] } }
    expect(leitura.result.tools.map((t) => t.name)).toEqual(['ver_resumo_do_mes', 'ver_agenda'])
    const escrita = (await responderMcp(msg('tools/list'), ctx('leitura_e_escrita'), dep())) as { result: { tools: { name: string }[] } }
    expect(escrita.result.tools.map((t) => t.name)).toContain('adicionar_item_de_compra')
  })
  it('executa com a entrada e devolve o JSON', async () => {
    const executar = vi.fn(async () => [{ titulo: 'Dentista' }])
    const r = await responderMcp(msg('tools/call', { name: 'ver_agenda', arguments: { dias: 3 } }), ctx(), dep(executar))
    expect(executar).toHaveBeenCalledWith('ver_agenda', ctx(), { dias: 3 })
    expect(r).toEqual({ jsonrpc: '2.0', id: 1, result: { content: [{ type: 'text', text: '[{"titulo":"Dentista"}]' }] } })
  })
  it('ferramenta desconhecida ou ainda não pronta: erro de parâmetro', async () => {
    for (const name of ['apagar_tudo', 'ver_veiculos', undefined]) {
      expect(await responderMcp(msg('tools/call', { name }), ctx(), dep())).toMatchObject({ error: { code: ERRO_PARAMETROS } })
    }
  })
  it('escrita numa conexão só de leitura: explica, sem executar', async () => {
    const executar = vi.fn()
    const r = await responderMcp(msg('tools/call', { name: 'adicionar_item_de_compra', arguments: { nome: 'Leite' } }), ctx('leitura'), dep(executar))
    expect(r).toMatchObject({ result: { isError: true, content: [{ text: TEXTO_SO_LEITURA }] } })
    expect(executar).not.toHaveBeenCalled()
  })
  it('entrada errada não executa', async () => {
    const executar = vi.fn()
    const r = await responderMcp(msg('tools/call', { name: 'ver_agenda', arguments: { dias: 'muitos' } }), ctx(), dep(executar))
    expect(r).toMatchObject({ result: { isError: true } })
    expect(executar).not.toHaveBeenCalled()
  })
  it('erro de uso volta como texto; falha interna sem detalhe', async () => {
    const uso = await responderMcp(msg('tools/call', { name: 'ver_resumo_do_mes', arguments: { mes: '2026-13' } }), ctx(), dep(vi.fn(async () => { throw new ErroDeUso('Informe o mês como AAAA-MM.') })))
    expect(uso).toMatchObject({ result: { isError: true, content: [{ text: 'Informe o mês como AAAA-MM.' }] } })
    const falha = await responderMcp(msg('tools/call', { name: 'ver_agenda' }), ctx(), dep(vi.fn(async () => { throw new Error('senha do banco: xyz') })))
    expect(falha).toMatchObject({ error: { code: ERRO_INTERNO } })
    expect(JSON.stringify(falha)).not.toContain('xyz')
  })
  it('método desconhecido', async () => {
    expect(await responderMcp(msg('resources/list'), ctx(), dep())).toMatchObject({ error: { code: ERRO_METODO } })
  })
})
