// A análise do Levia no formato do Muse (docs/passagem-analises.md). Só regras puras: o que sai passa pela lista branca, peça por peça.
import type { Analise } from '@/lib/analises/analise'
import { aplicarListaBranca, aplicarListaBrancaEmLista } from './lista-branca'

export function analiseParaOMuse(a: Analise): Record<string, unknown> {
  return {
    ...aplicarListaBranca('analise', { hoje: a.hoje, mes: a.mes, mesAnterior: a.mesAnterior, ateODia: a.ateODia }),
    atencao: aplicarListaBrancaEmLista('analise-atencao', a.atencao),
    comparativo: aplicarListaBrancaEmLista('analise-comparativo', a.comparativo),
    proximosDias: aplicarListaBrancaEmLista('analise-proximos', a.proximosDias),
    frases: aplicarListaBrancaEmLista('analise-frases', a.frases.map((texto) => ({ texto }))),
  }
}
