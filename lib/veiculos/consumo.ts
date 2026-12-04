// Consumo pelo método do tanque cheio. Função pura, sem banco.
//
// Entre dois abastecimentos de tanque cheio: km rodados ÷ (litros colocados depois do primeiro, até o segundo, parciais do meio incluídos).
// O litro do primeiro tanque cheio não conta: ele repõe o que foi gasto ANTES dele.
// Sem dois tanques cheios, não há dado: devolve nulls ("sem dados" na tela).
import type { Abastecimento } from './km'

export type Consumo = {
  // Média de todos os trechos (km totais ÷ litros totais), ou null.
  medio: number | null
  // Consumo do último trecho fechado, ou null.
  ultimo: number | null
  // Quantos trechos entre tanques cheios entraram na conta.
  trechos: number
}

// Do mais antigo para o mais novo; no mesmo dia, pelo km (o odômetro só cresce) e depois pelo id, para ficar estável.
export function ordenarAbastecimentos<T extends Pick<Abastecimento, 'id' | 'data' | 'km'>>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.km - b.km || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)))
}

export function calcularConsumo(abastecimentos: readonly Abastecimento[]): Consumo {
  let ancora: Abastecimento | null = null
  let quantidade = 0
  let kmTotal = 0
  let quantidadeTotal = 0
  let trechos = 0
  let ultimo: number | null = null
  for (const a of ordenarAbastecimentos(abastecimentos)) {
    // Antes do primeiro tanque cheio não há ponto de partida: os parciais iniciais não entram.
    if (!ancora) {
      if (a.tanqueCheio) ancora = a
      continue
    }
    quantidade += a.quantidade
    if (!a.tanqueCheio) continue
    const rodados = a.km - ancora.km
    if (rodados > 0 && quantidade > 0) {
      kmTotal += rodados
      quantidadeTotal += quantidade
      trechos += 1
      ultimo = rodados / quantidade
    }
    ancora = a
    quantidade = 0
  }
  return { medio: trechos > 0 ? kmTotal / quantidadeTotal : null, ultimo, trechos }
}
