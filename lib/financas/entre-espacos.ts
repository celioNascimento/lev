import { diaLocal, normalizarTexto } from './classificar'

// Em "Tudo" as movimentações da família e do espaço pessoal aparecem juntas. Dinheiro que a pessoa passou de um espaço
// para o outro (conta pessoal -> conta da família) apareceria duas vezes: como saída num lado e como entrada no outro.
// Aqui se acha esses pares para tratá-los como "entre contas suas". Função pura, sem banco.

export type LinhaParaPar = {
  id: string
  casaId: string
  valor: number
  data: string // ISO com fuso
  descricao: string
  contaTipo: 'BANK' | 'CREDIT'
  manual: boolean
  // Já é "entre contas suas" (marca da pessoa ou pessoa da casa): não entra de novo.
  interna: boolean
}

// Entrada e saída podem cair em dias seguidos (o banco de cada lado lança num dia).
export const JANELA_DIAS = 2

// Só transferências: Pix, TED, DOC ou "transferência" na descrição. Compra no débito com o mesmo valor não é par.
const PARECE_TRANSFERENCIA = /\b(pix|ted|doc|transfer\w*)\b/

const centavos = (v: number) => Math.round(Math.abs(v) * 100)
const diasEntre = (a: string, b: string) => Math.abs(Date.parse(`${diaLocal(a)}T00:00:00Z`) - Date.parse(`${diaLocal(b)}T00:00:00Z`)) / 86_400_000

// Devolve os ids das movimentações que formam par: uma saída e uma entrada do mesmo valor, em espaços diferentes,
// com até JANELA_DIAS de diferença. Cada movimentação entra em um par só: cada saída, da mais antiga à mais nova,
// fica com a entrada livre mais próxima no tempo.
// Só olha contas correntes (BANK), sem lançamento manual, e só quando há mais de um espaço nos dados.
export function parearEntreEspacos(linhas: readonly LinhaParaPar[]): Set<string> {
  const pares = new Set<string>()
  if (new Set(linhas.map((l) => l.casaId)).size < 2) return pares

  const candidatas = linhas.filter((l) => l.contaTipo === 'BANK' && !l.manual && !l.interna && l.valor !== 0 && PARECE_TRANSFERENCIA.test(normalizarTexto(l.descricao)))
  const entradasPorValor = new Map<number, LinhaParaPar[]>()
  for (const e of candidatas.filter((l) => l.valor > 0)) {
    const lista = entradasPorValor.get(centavos(e.valor)) ?? []
    lista.push(e)
    entradasPorValor.set(centavos(e.valor), lista)
  }

  // Das mais antigas para as mais novas, para o resultado não depender da ordem em que o banco devolveu.
  const saidas = candidatas.filter((l) => l.valor < 0).sort((a, b) => Date.parse(a.data) - Date.parse(b.data) || a.id.localeCompare(b.id))
  for (const saida of saidas) {
    let melhor: LinhaParaPar | null = null
    let menor = Infinity
    for (const entrada of entradasPorValor.get(centavos(saida.valor)) ?? []) {
      if (pares.has(entrada.id) || entrada.casaId === saida.casaId) continue
      const dias = diasEntre(saida.data, entrada.data)
      if (dias <= JANELA_DIAS && dias < menor) {
        menor = dias
        melhor = entrada
      }
    }
    if (melhor) {
      pares.add(saida.id)
      pares.add(melhor.id)
    }
  }
  return pares
}
