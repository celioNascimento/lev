// Confere o mapa de processos (docs/mapa) contra o repositório.
// Se este teste falhar, o mapa ficou para trás do código: atualize os arquivos de docs/mapa na mesma PR.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

type Seta = { de: string; para: string; rotulo?: string; opcional?: boolean }
type Etapa = {
  id: string
  raia: string
  linha: number
  titulo: string
  regras: string[]
  codigo?: string[]
  banco?: string[]
  docs?: string[]
  pendente?: string
  atencao?: string
  vaiPara?: string
  decisao?: boolean
}
type Processo = {
  id: string
  titulo: string
  resumo: string
  raias: string[]
  docs: string[]
  chave?: string
  etapas: Etapa[]
  setas: Seta[]
  estados?: {
    titulo: string
    campo: string
    lista: { id: string; nome: string }[]
    mudancas: { de: string; para: string; quem: string; como: string }[]
  }
  testes: { fluxo: string; arquivos: string[]; manual: boolean }[]
}
type Geral = {
  repositorio: string
  pastaDocs: string
  docs: Record<string, string>
  geral: {
    raias: string[]
    caixas: { processo: string; raia: string; linha: number }[]
    setas: Seta[]
    observacoes: string[]
    processos: string[]
  }
}

const raiz = join(__dirname, '..')
const pasta = join(raiz, 'docs/mapa')
const geral: Geral = JSON.parse(readFileSync(join(pasta, 'geral.json'), 'utf8'))
const arquivos = readdirSync(join(pasta, 'processos')).filter((a) => a.endsWith('.json')).sort()
const processos: Processo[] = arquivos.map((a) => JSON.parse(readFileSync(join(pasta, 'processos', a), 'utf8')))
const migrations = readdirSync(join(raiz, 'supabase/migrations'))
  .map((a) => readFileSync(join(raiz, 'supabase/migrations', a), 'utf8'))
  .join('\n')
const ids = processos.map((p) => p.id)

describe('mapa de processos: visão geral', () => {
  it('lista cada processo uma vez, na ordem dos arquivos', () => {
    expect(geral.geral.processos).toEqual(ids)
    expect(arquivos.map((a) => a.replace(/^\d+-/, '').replace(/\.json$/, ''))).toEqual(ids)
  })

  it('tem uma caixa por processo, sem duas na mesma linha e raia', () => {
    expect(geral.geral.caixas.map((c) => c.processo).sort()).toEqual([...ids].sort())
    const lugares = geral.geral.caixas.map((c) => `${c.linha}|${c.raia}`)
    expect(new Set(lugares).size).toBe(lugares.length)
    for (const c of geral.geral.caixas) expect(geral.geral.raias).toContain(c.raia)
  })

  it('liga setas só entre processos que existem', () => {
    for (const s of geral.geral.setas) {
      expect(ids).toContain(s.de)
      expect(ids).toContain(s.para)
    }
  })

  it('aponta para documentos que existem', () => {
    for (const nome of Object.values(geral.docs)) expect(existsSync(join(raiz, geral.pastaDocs, nome)), nome).toBe(true)
  })
})

describe.each(processos.map((p) => [p.id, p] as const))('processo %s', (_id, p) => {
  const etapas = new Set(p.etapas.map((e) => e.id))

  it('tem etapas com id único e sem duas na mesma linha e raia', () => {
    expect(etapas.size).toBe(p.etapas.length)
    const lugares = p.etapas.map((e) => `${e.linha}|${e.raia}`)
    expect(new Set(lugares).size).toBe(lugares.length)
    for (const e of p.etapas) {
      expect(p.raias, e.id).toContain(e.raia)
      expect(e.regras.length, e.id).toBeGreaterThan(0)
    }
  })

  it('cita código e testes que existem', () => {
    for (const e of p.etapas) for (const c of e.codigo ?? []) expect(existsSync(join(raiz, c)), `${e.id}: ${c}`).toBe(true)
    for (const t of p.testes) for (const a of t.arquivos) expect(existsSync(join(raiz, a)), a).toBe(true)
  })

  it('cita tabelas e funções que existem nas migrations', () => {
    for (const e of p.etapas)
      for (const b of e.banco ?? []) expect(new RegExp(`\\b${b}\\b`).test(migrations), `${e.id}: ${b}`).toBe(true)
  })

  it('cita documentos da lista', () => {
    for (const d of [...p.docs, ...p.etapas.flatMap((e) => e.docs ?? [])]) expect(geral.docs[d], d).toBeDefined()
  })

  it('liga setas e saídas só a etapas e processos que existem', () => {
    for (const s of p.setas) {
      expect(etapas.has(s.de), s.de).toBe(true)
      expect(etapas.has(s.para), s.para).toBe(true)
    }
    for (const e of p.etapas) if (e.vaiPara) expect(ids, e.id).toContain(e.vaiPara)
  })

  it('usa nos estados só valores da própria lista', () => {
    if (!p.estados) return
    const valores = new Set(p.estados.lista.map((x) => x.id))
    for (const m of p.estados.mudancas) {
      expect(valores.has(m.de), m.de).toBe(true)
      expect(valores.has(m.para), m.para).toBe(true)
    }
  })
})
