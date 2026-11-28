import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Componente de cliente não pode receber função de um componente de servidor (erro "Functions cannot be passed
// directly to Client Components"). Os testes de tela não pegam isso, porque rodam tudo no navegador.
// Regra: um componente de cliente usado por um componente de servidor só pode ter função como prop OPCIONAL
// (ganchos para teste, como `acao?` e `acoes?`).

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((n) => {
    const caminho = join(pasta, n)
    if (statSync(caminho).isDirectory()) return arquivos(caminho)
    return /\.tsx$/.test(n) && !/\.test\.tsx$/.test(n) ? [caminho] : []
  })
}

const todos = [...arquivos('components'), ...arquivos('app')]
const ehCliente = (c: string) => c.trimStart().startsWith("'use client'")
const conteudo = new Map(todos.map((f) => [f, readFileSync(f, 'utf8')]))

const clientes = todos.filter((f) => f.startsWith('components') && ehCliente(conteudo.get(f)!))
const usadosPeloServidor = clientes.filter((f) => {
  const nome = f.replace(/^components\/|\.tsx$/g, '')
  return todos.some((o) => o !== f && !ehCliente(conteudo.get(o)!) && conteudo.get(o)!.includes(`@/components/${nome}'`))
})

function propsObrigatoriasComFuncao(codigo: string): string[] {
  const inicio = codigo.indexOf('type Props = {')
  if (inicio < 0) return []
  let fundo = 0
  let fim = inicio
  for (let i = codigo.indexOf('{', inicio); i < codigo.length; i++) {
    if (codigo[i] === '{') fundo++
    if (codigo[i] === '}' && --fundo === 0) { fim = i; break }
  }
  const bloco = codigo.slice(codigo.indexOf('{', inicio) + 1, fim)
  return bloco.split(/\n|;/).filter((l) => l.includes('=>') && !/\w\?:/.test(l))
}

describe('props dos componentes de cliente usados pelo servidor', () => {
  it('há componentes de cliente usados pelo servidor para checar', () => {
    expect(usadosPeloServidor.length).toBeGreaterThan(3)
  })
  for (const f of usadosPeloServidor) {
    it(`${f} não exige função nas props`, () => {
      expect(propsObrigatoriasComFuncao(conteudo.get(f)!)).toEqual([])
    })
  }
})
