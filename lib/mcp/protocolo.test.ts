import { describe, expect, it } from 'vitest'
import { acharFerramenta } from './ferramentas'
import {
  ERRO_FORMATO,
  ERRO_PARAMETROS,
  ERRO_PEDIDO,
  VERSAO_PADRAO,
  conferirEntrada,
  ehNotificacao,
  erroDaFerramenta,
  ferramentaParaMcp,
  lerChamada,
  respostaDoInitialize,
  resultadoDaFerramenta,
  versaoCombinada,
} from './protocolo'

describe('ler a chamada', () => {
  it('lê pedido com id e parâmetros', () => {
    expect(lerChamada('{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}')).toEqual({ ok: true, chamada: { id: 1, metodo: 'tools/list', params: {} } })
    expect(lerChamada('{"jsonrpc":"2.0","id":"a","method":"ping"}')).toEqual({ ok: true, chamada: { id: 'a', metodo: 'ping', params: {} } })
  })
  it('notificação não tem id', () => {
    const r = lerChamada('{"jsonrpc":"2.0","method":"notifications/initialized"}')
    expect(r.ok && ehNotificacao(r.chamada)).toBe(true)
  })
  it('recusa JSON ruim, lote, versão errada, id estranho e parâmetros que não são objeto', () => {
    expect(lerChamada('{')).toMatchObject({ ok: false, resposta: { error: { code: ERRO_FORMATO } } })
    expect(lerChamada('[{"jsonrpc":"2.0","id":1,"method":"ping"}]')).toMatchObject({ ok: false, resposta: { error: { code: ERRO_PEDIDO } } })
    expect(lerChamada('{"jsonrpc":"1.0","id":1,"method":"ping"}')).toMatchObject({ ok: false, resposta: { error: { code: ERRO_PEDIDO } } })
    expect(lerChamada('{"jsonrpc":"2.0","id":{},"method":"ping"}')).toMatchObject({ ok: false, resposta: { error: { code: ERRO_PEDIDO } } })
    expect(lerChamada('{"jsonrpc":"2.0","id":2,"method":"ping","params":[1]}')).toMatchObject({ ok: false, resposta: { id: 2, error: { code: ERRO_PARAMETROS } } })
  })
})

describe('initialize', () => {
  it('usa a versão pedida quando conhece; senão a mais nova', () => {
    expect(versaoCombinada('2025-06-18')).toBe('2025-06-18')
    expect(versaoCombinada('1999-01-01')).toBe(VERSAO_PADRAO)
    expect(versaoCombinada(undefined)).toBe(VERSAO_PADRAO)
  })
  it('anuncia só ferramentas, sem mudança de lista', () => {
    const r = respostaDoInitialize({ protocolVersion: '2025-06-18' }, '0.1.0')
    expect(r).toMatchObject({ protocolVersion: '2025-06-18', capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'levia', title: 'Levia', version: '0.1.0' } })
    expect(String(r.instructions)).toContain('confirma no Levia')
  })
})

describe('ferramentas no formato do MCP', () => {
  it('nome, título, descrição, esquema e dicas', () => {
    const f = ferramentaParaMcp(acharFerramenta('ver_agenda')!)
    expect(f).toMatchObject({ name: 'ver_agenda', title: 'Agenda', inputSchema: { type: 'object', additionalProperties: false }, annotations: { readOnlyHint: true, openWorldHint: false } })
  })
})

describe('conferir a entrada', () => {
  const agenda = acharFerramenta('ver_agenda')!.entrada
  const cabe = acharFerramenta('ver_se_cabe_no_orcamento')!.entrada
  const vencimento = acharFerramenta('propor_vencimento_do_veiculo')!.entrada
  const servico = acharFerramenta('propor_servico_do_veiculo')!.entrada
  it('aceita o que o esquema pede; sem entrada vale objeto vazio', () => {
    expect(conferirEntrada(agenda, undefined)).toBeNull()
    expect(conferirEntrada(agenda, { dias: 7 })).toBeNull()
    expect(conferirEntrada(cabe, { categoria: 'Lazer', valor: 42.9 })).toBeNull()
    expect(conferirEntrada(servico, { apelido: 'Carro', km: 1000, itens: ['Óleo'] })).toBeNull()
  })
  it('recusa campo a mais, falta, tipo errado e valor fora da lista', () => {
    expect(conferirEntrada(agenda, { dias: 7, casaId: 'x' })).toContain('casaId')
    expect(conferirEntrada(cabe, { categoria: 'Lazer' })).toContain('valor')
    expect(conferirEntrada(agenda, { dias: 1.5 })).toContain('dias')
    expect(conferirEntrada(cabe, { categoria: 'Lazer', valor: '42' })).toContain('valor')
    expect(conferirEntrada(servico, { apelido: 'Carro', km: 1, itens: [1] })).toContain('itens')
    expect(conferirEntrada(vencimento, { apelido: 'C', tipo: 'cnh', novaData: '2027-01-01' })).toContain('tipo')
    expect(conferirEntrada(agenda, 'texto')).toBe('A entrada deve ser um objeto.')
  })
})

describe('resultado', () => {
  it('dados viram texto JSON; erro de uso volta com isError', () => {
    expect(resultadoDaFerramenta([{ a: 1 }])).toEqual({ content: [{ type: 'text', text: '[{"a":1}]' }] })
    expect(erroDaFerramenta('Mês inválido.')).toEqual({ content: [{ type: 'text', text: 'Mês inválido.' }], isError: true })
  })
})
