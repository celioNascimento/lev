import { cacheLife } from 'next/cache'
import { ptaxDolarVenda } from './cotacao'

// A cotação de um dia passado não muda: fica guardada por dias. Falha de rede lança e, por isso, não é guardada.
export async function cotacaoDolarDoDia(dia: string): Promise<number | null> {
  'use cache'
  cacheLife('days')
  return ptaxDolarVenda(dia, async (endereco) => {
    const r = await fetch(endereco, { signal: AbortSignal.timeout(5000) })
    if (!r.ok) throw new Error(`PTAX respondeu ${r.status}`)
    return r.json()
  })
}
