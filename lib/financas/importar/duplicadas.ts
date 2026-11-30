import type { LinhaImportada } from './tipos'

// Separa o que já existe do que é novo. Cada lançamento que já existe "gasta" no máximo UMA linha do arquivo
// (duas compras iguais no mesmo dia continuam sendo duas). Compara valor e dia; `toleranciaDias` cobre o Pluggy,
// que às vezes mostra a compra do cartão um dia antes do que o banco informa.

export type Existente = { data: string; valor: number; idExterno?: string | null }

const cents = (v: number) => Math.round(v * 100)
const dias = (d: string) => Math.floor(Date.parse(`${d}T00:00:00Z`) / 86_400_000)

export function separarNovas(linhas: LinhaImportada[], existentes: Existente[], toleranciaDias = 0) {
  const usados = new Set<number>()
  const jaTem = new Set<number>() // índices das linhas do arquivo que já existem
  const ids = new Set(existentes.map((e) => e.idExterno).filter((x): x is string => Boolean(x)))

  // 1) o mesmo identificador do banco, com o mesmo valor: é a mesma movimentação
  linhas.forEach((l, i) => {
    if (!l.idExterno || !ids.has(l.idExterno)) return
    const k = existentes.findIndex((e, j) => !usados.has(j) && e.idExterno === l.idExterno && cents(e.valor) === cents(l.valor))
    if (k >= 0) {
      usados.add(k)
      jaTem.add(i)
    }
  })
  // 2) mesmo valor e mesmo dia; depois, dias vizinhos
  for (let folga = 0; folga <= toleranciaDias; folga++) {
    linhas.forEach((l, i) => {
      if (jaTem.has(i)) return
      const k = existentes.findIndex((e, j) => !usados.has(j) && cents(e.valor) === cents(l.valor) && Math.abs(dias(e.data) - dias(l.data)) === folga)
      if (k >= 0) {
        usados.add(k)
        jaTem.add(i)
      }
    })
  }
  return {
    novas: linhas.filter((_, i) => !jaTem.has(i)),
    repetidas: linhas.filter((_, i) => jaTem.has(i)),
  }
}
