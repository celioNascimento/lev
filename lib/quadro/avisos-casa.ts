import { estadoDoLembrete, type Lembrete } from './lembretes'
import { estadoDaTarefa, podeReceberTarefa, type Tarefa } from './tarefas'
import type { PapelQuadro } from './compras'

// Regras puras do que a casa e a família acrescentam ao aviso das 8h (sem banco, sem rede, sem relógio).
// Decisões do Célio (13/12): o PRAZO de tarefas e lembretes entra no resumo da manhã; a atribuição já avisa na hora.
// Recebe só o responsável, que ainda faz parte da mesma casa (adulto ou filho; o tablet nunca).
// Texto: só títulos (e a hora do lembrete). Nunca matéria, recado ou valor.

export type TarefaAberta = { casaId: string; tarefa: Pick<Tarefa, 'responsavelId' | 'titulo' | 'prazo' | 'feitaEm' | 'conferidaEm'> }
export type LembreteAberto = { casaId: string; lembrete: Pick<Lembrete, 'responsavelId' | 'titulo' | 'dia' | 'hora' | 'feitoEm'> }
export type MembroDaCasa = { casaId: string; userId: string; papel: PapelQuadro }

export type ItemDaCasa = { titulo: string; hora: string | null }
// `atrasados` = tarefas e lembretes que ficaram para trás (só a contagem; os títulos ficam no Quadro).
export type ItensDaCasa = { tarefas: ItemDaCasa[]; lembretes: ItemDaCasa[]; atrasados: number }

export const temItensDaCasa = (c: ItensDaCasa | null | undefined): c is ItensDaCasa => Boolean(c && (c.tarefas.length > 0 || c.lembretes.length > 0 || c.atrasados > 0))

export function itensDaCasaPorPessoa(
  tarefas: readonly TarefaAberta[],
  lembretes: readonly LembreteAberto[],
  membros: readonly MembroDaCasa[],
  hoje: string,
): Map<string, ItensDaCasa> {
  const recebem = new Set(membros.filter((m) => podeReceberTarefa(m.papel)).map((m) => `${m.casaId}\u0000${m.userId}`))
  const porPessoa = new Map<string, ItensDaCasa>()
  const dela = (userId: string) => {
    const atual = porPessoa.get(userId) ?? { tarefas: [], lembretes: [], atrasados: 0 }
    porPessoa.set(userId, atual)
    return atual
  }
  for (const { casaId, tarefa: t } of tarefas) {
    if (!recebem.has(`${casaId}\u0000${t.responsavelId}`)) continue
    const estado = estadoDaTarefa(t, hoje)
    if (estado === 'atrasada') dela(t.responsavelId).atrasados += 1
    else if (estado === 'a_fazer' && t.prazo === hoje) dela(t.responsavelId).tarefas.push({ titulo: t.titulo, hora: null })
  }
  for (const { casaId, lembrete: l } of lembretes) {
    if (!recebem.has(`${casaId}\u0000${l.responsavelId}`)) continue
    const estado = estadoDoLembrete(l, hoje)
    if (estado === 'atrasado') dela(l.responsavelId).atrasados += 1
    else if (estado === 'a_fazer' && l.dia === hoje) dela(l.responsavelId).lembretes.push({ titulo: l.titulo, hora: l.hora })
  }
  return porPessoa
}
