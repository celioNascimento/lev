import { describe, expect, it } from 'vitest'
import { MENSAGENS_CONCILIACAO, MENSAGEM_CONCILIACAO_GENERICA, codigoDaConciliacao, mensagemDaConciliacao, resumoDoQueHerda, type Herda } from './conciliacao-erros'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const vazio: Herda = { categoria: 0, observacao: 0, tags: 0, ajustes: 0, fatura: 0, projeto: 0, veiculo: 0 }

describe('codigoDaConciliacao', () => {
  it('acha o código no texto do erro do banco, com ou sem prefixo', () => {
    expect(codigoDaConciliacao('conflito:divisao')).toBe('conflito:divisao')
    expect(codigoDaConciliacao('P0001: invalido:fora_da_janela')).toBe('invalido:fora_da_janela')
    expect(codigoDaConciliacao('nao_encontrado:banco')).toBe('nao_encontrado:banco')
  })
  it('ignora o que não é um código nosso', () => {
    expect(codigoDaConciliacao('conflito:inventado')).toBeUndefined()
    expect(codigoDaConciliacao('permission denied for function')).toBeUndefined()
    expect(codigoDaConciliacao(undefined)).toBeUndefined()
    expect(codigoDaConciliacao(42)).toBeUndefined()
  })
})

describe('mensagemDaConciliacao', () => {
  it('toda mensagem é em português claro, sem o código técnico', () => {
    for (const [codigo, msg] of Object.entries(MENSAGENS_CONCILIACAO)) {
      expect(msg.length, codigo).toBeGreaterThan(15)
      expect(msg, codigo).not.toMatch(/conflito:|invalido:|nao_encontrado:/)
    }
  })
  it('código desconhecido ou ausente cai na mensagem geral', () => {
    expect(mensagemDaConciliacao(undefined)).toBe(MENSAGEM_CONCILIACAO_GENERICA)
    expect(mensagemDaConciliacao('x:y')).toBe(MENSAGEM_CONCILIACAO_GENERICA)
  })
  it('todo código que a função do banco levanta tem mensagem (a migration e a lista andam juntas)', () => {
    const sql = readFileSync(join(process.cwd(), 'supabase', 'migrations', '20261212200000_conciliacao_manual_banco.sql'), 'utf8').replace(/--.*$/gm, '')
    const levantados = new Set([...sql.matchAll(/'((?:conflito|invalido|nao_encontrado):[a-z_]+)'/g)].map((m) => m[1]))
    expect(levantados.size).toBeGreaterThan(10)
    for (const c of levantados) expect(MENSAGENS_CONCILIACAO[c], `sem mensagem para ${c}`).toBeTruthy()
    for (const c of Object.keys(MENSAGENS_CONCILIACAO)) expect(levantados.has(c), `${c} nunca é levantado pela função`).toBe(true)
  })
})

describe('resumoDoQueHerda', () => {
  it('sem nada para passar, só avisa que o manual será apagado', () => {
    expect(resumoDoQueHerda(vazio)).toBe('O lançamento feito à mão será apagado. Não há nada para passar para o do banco.')
  })
  it('lista o que passa, no singular e no plural', () => {
    expect(resumoDoQueHerda({ ...vazio, categoria: 1 })).toContain('fica com a categoria que você escolheu')
    expect(resumoDoQueHerda({ ...vazio, categoria: 1, observacao: 1 })).toContain('a categoria e a observação')
    expect(resumoDoQueHerda({ ...vazio, categoria: 1, observacao: 1, tags: 2 })).toContain('a categoria, a observação e as tags')
    expect(resumoDoQueHerda({ ...vazio, tags: 1 })).toContain('a tag')
    expect(resumoDoQueHerda({ ...vazio, projeto: 1, veiculo: 1, fatura: 1, ajustes: 1 })).toContain('o projeto, o veículo, a fatura escolhida e as marcas de caixa')
  })
  it('sempre diz que o manual será apagado', () => {
    expect(resumoDoQueHerda({ ...vazio, categoria: 1 })).toContain('será apagado')
  })
})
