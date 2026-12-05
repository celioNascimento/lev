import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FORA_DO_ARQUIVO, nomeDoArquivo, removerColunas, TABELAS_DA_CONTA, TABELAS_DA_PESSOA_NA_FAMILIA, TABELAS_DO_MEU } from './exportacao'

describe('removerColunas', () => {
  it('tira só as colunas pedidas', () => {
    expect(removerColunas([{ a: 1, b: 2 }, { a: 3, b: 4 }], ['b'])).toEqual([{ a: 1 }, { a: 3 }])
  })
  it('sem colunas para tirar, devolve as mesmas linhas', () => {
    const l = [{ a: 1 }]
    expect(removerColunas(l, undefined)).toBe(l)
    expect(removerColunas(l, [])).toBe(l)
  })
})

describe('nomeDoArquivo', () => {
  it('usa a data do pedido', () => {
    expect(nomeDoArquivo(new Date('2026-12-05T10:00:00Z'))).toBe('lev-meus-dados-2026-12-05.json')
  })
})

describe('listas de tabelas', () => {
  it('não repetem tabela dentro de cada lista', () => {
    for (const lista of [TABELAS_DO_MEU, TABELAS_DA_PESSOA_NA_FAMILIA, TABELAS_DA_CONTA]) {
      const nomes = lista.map((t) => t.tabela)
      expect(new Set(nomes).size).toBe(nomes.length)
    }
  })
  it('toda tabela tem ordem de leitura (para paginar sem repetir linha)', () => {
    for (const t of [...TABELAS_DO_MEU, ...TABELAS_DA_PESSOA_NA_FAMILIA, ...TABELAS_DA_CONTA]) expect(t.ordem.length, t.tabela).toBeGreaterThan(0)
  })
  it('o que é segredo nunca sai: hashes de código, endereço e chaves do aviso, id do Pluggy', () => {
    const omitidas = (n: string, l = TABELAS_DO_MEU) => l.find((t) => t.tabela === n)?.omitir ?? []
    expect(omitidas('casa_convites')).toContain('codigo_hash')
    expect(omitidas('casa_tablet_codigos')).toContain('codigo_hash')
    expect(omitidas('conexoes_bancarias')).toContain('pluggy_item_id')
    expect(omitidas('assinaturas_push', TABELAS_DA_CONTA)).toEqual(expect.arrayContaining(['endpoint', 'p256dh', 'auth']))
    expect(TABELAS_DA_PESSOA_NA_FAMILIA.find((t) => t.tabela === 'casa_convites')?.omitir).toContain('codigo_hash')
  })
  it('o material de chaves do cofre não entra em nenhuma lista', () => {
    const todas = [...TABELAS_DO_MEU, ...TABELAS_DA_PESSOA_NA_FAMILIA, ...TABELAS_DA_CONTA].map((t) => t.tabela)
    expect(todas).not.toContain('cofre_perfis')
    expect(todas).not.toContain('cofre_chave_casa')
  })
})

// Quem criar uma tabela nova com `casa_id` é lembrado aqui: ela precisa entrar no arquivo de "Meus dados" ou ser excluída de propósito, com o motivo.
describe('cobertura das migrations', () => {
  it('toda tabela com casa_id está em TABELAS_DO_MEU, TABELAS_DA_CONTA ou FORA_DO_ARQUIVO', () => {
    const pasta = join(process.cwd(), 'supabase', 'migrations')
    const comCasa = new Set<string>()
    for (const f of readdirSync(pasta).filter((x) => x.endsWith('.sql'))) {
      const texto = readFileSync(join(pasta, f), 'utf8')
      for (const m of texto.matchAll(/create table (?:if not exists )?public\.(\w+)\s*\(([\s\S]*?)\n\);/gi)) {
        if (/\bcasa_id\b/.test(m[2])) comCasa.add(m[1])
      }
    }
    const cobertas = new Set([...TABELAS_DO_MEU.map((t) => t.tabela), ...TABELAS_DA_CONTA.map((t) => t.tabela), ...Object.keys(FORA_DO_ARQUIVO)])
    const faltando = [...comCasa].filter((t) => t !== 'casas' && !cobertas.has(t))
    expect(faltando, `tabelas com casa_id fora de "Meus dados": ${faltando.join(', ')}`).toEqual([])
  })
})
