// O card "Atenção do mês" da tela inicial: duas linhas, a do Levia (o que ele calculou) e a do Muse (o que o Muse devolveu, com selo).
// Só regras puras: o texto sai da mesma análise da tela Análises (lib/analises/analise.ts) e da Leitura do Muse já validada.

import { fraseDoTopo, type Analise } from '@/lib/analises/analise'
import type { Achado } from '@/lib/muse/leitura'

export type LinhaDoCard = { titulo: string; detalhe: string | null; urgente: boolean }
export type CardDaAtencao = { levia: LinhaDoCard; muse: LinhaDoCard | null }

const pontos = (n: number) => `${n} ${n === 1 ? 'ponto' : 'pontos'}`

export function cardDaAtencaoDoMes(analise: Pick<Analise, 'resumo' | 'solucoes' | 'atencao' | 'frases'>, leitura: { achados: readonly Achado[]; quando: string } | null): CardDaAtencao {
  // Mesma conta do número da aba Atenção (pontos e soluções), sem a Leitura do Muse: ela tem a linha dela.
  const n = analise.resumo.pontos + analise.solucoes.length
  const urgente = analise.resumo.urgentes > 0 || analise.solucoes.some((s) => s.urgente)
  const levia: LinhaDoCard =
    n === 0
      ? { titulo: 'Nada pedindo atenção agora', detalhe: null, urgente: false }
      : { titulo: n === 1 ? '1 ponto pede atenção' : `${n} pontos pedem atenção`, detalhe: analise.solucoes.find((s) => s.urgente)?.titulo ?? (fraseDoTopo(analise) || null), urgente }
  const achado = leitura ? (leitura.achados.find((a) => a.urgente) ?? leitura.achados[0]) : undefined
  const muse: LinhaDoCard | null = leitura && achado ? { titulo: achado.titulo, detalhe: `${pontos(leitura.achados.length)} · ${leitura.quando}`, urgente: leitura.achados.some((a) => a.urgente) } : null
  return { levia, muse }
}
