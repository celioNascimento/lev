import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { comFiltroDeEspaco } from './filtro-espaco'

// Cliente falso no formato do Supabase: from(tabela).select(...) devolve um construtor que aceita .in/.eq e registra tudo.
function clienteFalso() {
  const chamadas: unknown[][] = []
  const construtor = (tabela: string) => {
    const c: Record<string, unknown> = {}
    c.select = function (this: unknown, ...a: unknown[]) {
      chamadas.push(['select', tabela, ...a])
      return c
    }
    c.in = (...a: unknown[]) => {
      chamadas.push(['in', tabela, ...a])
      return c
    }
    c.eq = (...a: unknown[]) => {
      chamadas.push(['eq', tabela, ...a])
      return c
    }
    c.insert = (...a: unknown[]) => {
      chamadas.push(['insert', tabela, ...a])
      return c
    }
    return c
  }
  const db = { from: construtor, auth: { getUser: () => 'usuario' }, marca: 42 } as unknown as SupabaseClient
  return { db, chamadas }
}

describe('comFiltroDeEspaco', () => {
  it('sem filtro (null), devolve o próprio cliente', () => {
    const { db } = clienteFalso()
    expect(comFiltroDeEspaco(db, null)).toBe(db)
  })

  it('toda leitura ganha casa_id in (...), e o resto da cadeia segue funcionando', () => {
    const { db, chamadas } = clienteFalso()
    const filtrado = comFiltroDeEspaco(db, ['casa-1'])
    filtrado.from('transacoes_bancarias').select('id, valor').eq('conta_id', 'c1')
    expect(chamadas).toEqual([
      ['select', 'transacoes_bancarias', 'id, valor'],
      ['in', 'transacoes_bancarias', 'casa_id', ['casa-1']],
      ['eq', 'transacoes_bancarias', 'conta_id', 'c1'],
    ])
  })

  it('aceita mais de uma casa e opções do select (ex.: contagem)', () => {
    const { db, chamadas } = clienteFalso()
    comFiltroDeEspaco(db, ['a', 'b']).from('projetos').select('id', { count: 'exact', head: true })
    expect(chamadas).toContainEqual(['in', 'projetos', 'casa_id', ['a', 'b']])
    expect(chamadas[0]).toEqual(['select', 'projetos', 'id', { count: 'exact', head: true }])
  })

  it('a tabela casas não tem casa_id: não filtra', () => {
    const { db, chamadas } = clienteFalso()
    comFiltroDeEspaco(db, ['casa-1']).from('casas').select('id, tipo')
    expect(chamadas).toEqual([['select', 'casas', 'id, tipo']])
  })

  it('gravações passam direto, sem filtro', () => {
    const { db, chamadas } = clienteFalso()
    comFiltroDeEspaco(db, ['casa-1']).from('tags').insert({ nome: 'x' })
    expect(chamadas).toEqual([['insert', 'tags', { nome: 'x' }]])
  })

  it('o restante do cliente (auth, propriedades) segue igual', () => {
    const { db } = clienteFalso()
    const filtrado = comFiltroDeEspaco(db, ['casa-1']) as unknown as { auth: { getUser: () => string }; marca: number }
    expect(filtrado.auth.getUser()).toBe('usuario')
    expect(filtrado.marca).toBe(42)
  })

  it('espaço sem casa nenhuma filtra por lista vazia (não mostra nada)', () => {
    const { db, chamadas } = clienteFalso()
    comFiltroDeEspaco(db, []).from('tags').select('id')
    expect(chamadas).toContainEqual(['in', 'tags', 'casa_id', []])
  })
})

describe('comFiltroDeEspaco com o cliente de verdade do Supabase', () => {
  async function urlDa(consulta: (db: SupabaseClient) => PromiseLike<unknown>, ids: string[] | null) {
    const { createClient } = await import('@supabase/supabase-js')
    const urls: string[] = []
    const fetchFalso = (async (entrada: RequestInfo | URL) => {
      urls.push(String(entrada))
      return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } })
    }) as typeof fetch
    const db = createClient('http://localhost:54321', 'chave-falsa', { global: { fetch: fetchFalso }, auth: { persistSession: false } })
    await consulta(comFiltroDeEspaco(db, ids))
    return urls[0]
  }

  it('a consulta sai com casa_id=in.(...) na URL, junto com os outros filtros', async () => {
    const url = await urlDa((db) => db.from('tags').select('id, nome').eq('fora_da_media', true).order('nome'), ['casa-1', 'casa-2'])
    expect(decodeURIComponent(url)).toContain('casa_id=in.(casa-1,casa-2)')
    expect(url).toContain('fora_da_media=eq.true')
    expect(url).toContain('/rest/v1/tags?')
  })
  it('select aninhado também recebe o filtro na tabela de cima', async () => {
    const url = await urlDa((db) => db.from('transacoes_bancarias').select('id, contas_bancarias(tipo)').limit(5), ['casa-1'])
    expect(decodeURIComponent(url)).toContain('casa_id=in.(casa-1)')
  })
  it('contagem (head) funciona e sem filtro (null) a URL não leva casa_id', async () => {
    const com = await urlDa((db) => db.from('projetos').select('id', { count: 'exact', head: true }), ['casa-1'])
    expect(decodeURIComponent(com)).toContain('casa_id=in.(casa-1)')
    const sem = await urlDa((db) => db.from('projetos').select('id'), null)
    expect(sem).not.toContain('casa_id')
  })
  it('a tabela casas não leva filtro', async () => {
    const url = await urlDa((db) => db.from('casas').select('id, tipo'), ['casa-1'])
    expect(url).not.toContain('casa_id')
  })
})
