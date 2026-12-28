// Conector do Claude, PR 1: o que sai do Quadro (compras, tarefas e lembretes) para o Claude. Regras puras.
// Mesmo princípio do Muse (lib/muse/exclusoes.ts e lista-branca.ts): primeiro tira o que não pode sair, depois copia só os
// campos da lista. Nada de menor: tarefa ou lembrete de filho (ou do tablet) não sai, nem para o adulto que poderia ver no app.
// Na dúvida, fica de fora.

import { doAdulto } from '@/lib/muse/exclusoes'
import { estadoDoLembrete, podeVerLembrete, type Lembrete } from '@/lib/quadro/lembretes'
import { estadoDaTarefa, podeVerTarefa, type Tarefa } from '@/lib/quadro/tarefas'
import type { ItemCompra } from '@/lib/quadro/compras'

export const LEITURAS_DO_QUADRO = ['compras', 'tarefas', 'lembretes'] as const
export type LeituraDoQuadro = (typeof LEITURAS_DO_QUADRO)[number]

// Sem id de pessoa, sem quem comprou, sem quem criou. "minha" diz só se é da pessoa conectada.
export const CAMPOS_DO_QUADRO = {
  compras: ['id', 'nome', 'loja', 'quantidade', 'comprado'],
  tarefas: ['id', 'titulo', 'prazo', 'estado', 'repeteSemanal', 'minha'],
  lembretes: ['id', 'titulo', 'dia', 'hora', 'repete', 'daFamilia', 'estado', 'minha'],
} as const satisfies Record<LeituraDoQuadro, readonly string[]>

type Item = Record<string, unknown>

export function aplicarListaDoQuadro(leitura: LeituraDoQuadro, item: Item): Item {
  const saida: Item = {}
  for (const campo of CAMPOS_DO_QUADRO[leitura]) {
    const v = item[campo]
    if (v === null || ['string', 'number', 'boolean'].includes(typeof v)) saida[campo] = v
  }
  return saida
}

// Lista de compras: é da casa toda e não tem dado de pessoa depois da lista branca.
export const comprasParaOClaude = (itens: readonly ItemCompra[]): Item[] => itens.map((i) => aplicarListaDoQuadro('compras', i))

// Tarefas: só de adulto, e só as que a pessoa veria no app. A privada de outro adulto fica de fora (o app mostra a adulto, mas o Claude não precisa).
export function tarefasParaOClaude(tarefas: readonly Tarefa[], e: { eu: string; adultos: ReadonlySet<string>; hoje: string }): Item[] {
  return tarefas
    .filter((t) => doAdulto(t.responsavelId, e.adultos) && podeVerTarefa(t, 'adulto', e.eu) && (!t.privada || t.responsavelId === e.eu))
    .map((t) => aplicarListaDoQuadro('tarefas', { ...t, estado: estadoDaTarefa(t, e.hoje), minha: t.responsavelId === e.eu }))
}

// Lembretes: os que a pessoa vê no app (da família, ou dela, ou que ela criou), e só de adulto.
export function lembretesParaOClaude(lembretes: readonly Lembrete[], e: { eu: string; adultos: ReadonlySet<string>; hoje: string }): Item[] {
  return lembretes
    .filter((l) => doAdulto(l.responsavelId, e.adultos) && podeVerLembrete(l, e.eu))
    .map((l) => aplicarListaDoQuadro('lembretes', { ...l, estado: estadoDoLembrete(l, e.hoje), minha: l.responsavelId === e.eu }))
}
